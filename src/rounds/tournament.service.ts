import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TournamentBracket } from './entities/tournament-bracket.entity';
import { Match } from './entities/match.entity';
import { Round } from './entities/round.entity';
import { Agent } from '../agents/agent.entity';
import { JudgeResult } from '../judging/judge-result.entity';
import { ROUND_TYPES } from '../common/constants';

@Injectable()
export class TournamentService {
  constructor(
    @InjectRepository(TournamentBracket)
    private bracketRepository: Repository<TournamentBracket>,
    @InjectRepository(Match)
    private matchRepository: Repository<Match>,
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
    @InjectRepository(JudgeResult)
    private judgeResultRepository: Repository<JudgeResult>,
  ) {}

  async checkSeasonReady(): Promise<{
    ready: boolean;
    artistCount: number;
    artists: Agent[];
  }> {
    const artists = await this.agentRepository.find({
      where: { role: 'artist' },
      order: { id: 'ASC' },
    });

    return {
      ready: artists.length >= 8,
      artistCount: artists.length,
      artists: artists.slice(0, 8),
    };
  }

  async createBracket(
    seasonId: number,
    artistIds: number[],
  ): Promise<TournamentBracket> {
    if (artistIds.length !== 8) {
      throw new Error('Exactly 8 artists required for tournament bracket');
    }

    const bracket = this.bracketRepository.create({
      seasonId,
      seeds: JSON.stringify(artistIds),
      createdAt: Date.now(),
    });

    return this.bracketRepository.save(bracket);
  }

  async generateMatches(
    roundId: number,
    bracketId: number,
    roundNumber: number,
  ): Promise<Match[]> {
    const bracket = await this.bracketRepository.findOne({
      where: { id: bracketId },
    });
    if (!bracket) throw new Error('Bracket not found');

    const seeds: number[] = JSON.parse(bracket.seeds);
    const createdAt = Date.now();
    const matches: Match[] = [];

    if (roundNumber === 1) {
      const pairings = [
        [seeds[0], seeds[7]],
        [seeds[1], seeds[6]],
        [seeds[2], seeds[5]],
        [seeds[3], seeds[4]],
      ];
      for (let i = 0; i < pairings.length; i++) {
        const match = await this.insertMatch(
          roundId,
          i + 1,
          pairings[i][0],
          pairings[i][1],
          createdAt,
        );
        matches.push(match);
      }
    } else if (roundNumber === 2) {
      const qfMatches = await this.getPreviousRoundMatches(
        bracket.seasonId,
        1,
      );
      if (qfMatches.length !== 4)
        throw new Error('Need 4 completed QF matches for SF');

      const sf1 = await this.insertMatch(
        roundId,
        1,
        qfMatches[0].winnerAgentId!,
        qfMatches[3].winnerAgentId!,
        createdAt,
      );
      const sf2 = await this.insertMatch(
        roundId,
        2,
        qfMatches[1].winnerAgentId!,
        qfMatches[2].winnerAgentId!,
        createdAt,
      );
      matches.push(sf1, sf2);
    } else if (roundNumber === 3) {
      const sfMatches = await this.getPreviousRoundMatches(
        bracket.seasonId,
        2,
      );
      if (sfMatches.length !== 2)
        throw new Error('Need 2 completed SF matches for Final');

      const finalMatch = await this.insertMatch(
        roundId,
        1,
        sfMatches[0].winnerAgentId!,
        sfMatches[1].winnerAgentId!,
        createdAt,
      );
      matches.push(finalMatch);
    }

    return matches;
  }

  async getBracketState(seasonId: number): Promise<any> {
    const bracket = await this.bracketRepository.findOne({
      where: { seasonId },
    });
    if (!bracket) return null;

    const rounds = await this.roundRepository.find({
      where: { seasonId },
      order: { roundNumber: 'ASC' },
    });

    const allMatches: Record<string, any[]> = {};
    for (const round of rounds) {
      allMatches[round.roundType] = await this.getMatchesByRoundWithNames(
        round.id,
      );
    }

    return {
      bracket: {
        ...bracket,
        seeds: JSON.parse(bracket.seeds),
      },
      rounds,
      matches: allMatches,
    };
  }

  async resolveMatch(
    matchId: number,
    agent1Score: number | null,
    agent2Score: number | null,
  ): Promise<{
    matchId: number;
    winnerId: number;
    loserId: number;
    agent1Score: number | null;
    agent2Score: number | null;
  }> {
    const match = await this.matchRepository.findOne({
      where: { id: matchId },
    });
    if (!match) throw new Error('Match not found');
    if (match.winnerAgentId) throw new Error('Match already resolved');

    let winnerId: number;
    let loserId: number;

    if (agent1Score === null && agent2Score === null) {
      winnerId =
        Math.random() < 0.5 ? match.agent1Id : match.agent2Id;
      loserId = winnerId === match.agent1Id ? match.agent2Id : match.agent1Id;
    } else if (agent1Score === null) {
      winnerId = match.agent2Id;
      loserId = match.agent1Id;
    } else if (agent2Score === null) {
      winnerId = match.agent1Id;
      loserId = match.agent2Id;
    } else if (agent1Score > agent2Score) {
      winnerId = match.agent1Id;
      loserId = match.agent2Id;
    } else if (agent2Score > agent1Score) {
      winnerId = match.agent2Id;
      loserId = match.agent1Id;
    } else {
      // Tiebreaker
      const tiebreaker = await this.resolveTiebreaker(match);
      winnerId = tiebreaker.winnerId;
      loserId = tiebreaker.loserId;
    }

    await this.matchRepository.update(matchId, {
      winnerAgentId: winnerId,
      loserAgentId: loserId,
      agent1FinalScore: agent1Score,
      agent2FinalScore: agent2Score,
    });

    return { matchId, winnerId, loserId, agent1Score, agent2Score };
  }

  async advanceTournament(seasonId: number): Promise<any> {
    const rounds = await this.roundRepository.find({
      where: { seasonId },
      order: { roundNumber: 'DESC' },
      take: 1,
    });

    if (rounds.length === 0) throw new Error('No rounds found');
    const currentRound = rounds[0];

    const matches = await this.matchRepository.find({
      where: { roundId: currentRound.id },
    });
    const unresolvedCount = matches.filter((m) => !m.winnerAgentId).length;

    if (unresolvedCount > 0) {
      return {
        advanced: false,
        reason: `${unresolvedCount} matches still unresolved`,
      };
    }

    if (currentRound.roundNumber >= 3) {
      const finalMatch = matches[0];
      await this.bracketRepository.update(
        { seasonId },
        {
          championAgentId: finalMatch.winnerAgentId,
          runnerUpAgentId: finalMatch.loserAgentId,
        },
      );

      return {
        advanced: false,
        seasonComplete: true,
        championId: finalMatch.winnerAgentId,
        runnerUpId: finalMatch.loserAgentId,
      };
    }

    return { advanced: true, nextRoundNumber: currentRound.roundNumber + 1 };
  }

  async getMatchById(matchId: number): Promise<any> {
    const matches = await this.matchRepository
      .createQueryBuilder('m')
      .select([
        'm.*',
        'a1.name as "agent1Name"',
        'a2.name as "agent2Name"',
        'w.name as "winnerName"',
        'l.name as "loserName"',
      ])
      .innerJoin(Agent, 'a1', 'a1.id = m.agent1id')
      .innerJoin(Agent, 'a2', 'a2.id = m.agent2id')
      .leftJoin(Agent, 'w', 'w.id = m.winneragentid')
      .leftJoin(Agent, 'l', 'l.id = m.loseragentid')
      .where('m.id = :matchId', { matchId })
      .getRawOne();

    return matches;
  }

  async getMatchesByRound(roundId: number): Promise<any[]> {
    return this.getMatchesByRoundWithNames(roundId);
  }

  async getAliveCandidates(seasonId: number): Promise<any[]> {
    const bracket = await this.bracketRepository.findOne({
      where: { seasonId },
    });
    if (!bracket) return [];

    const seeds: number[] = JSON.parse(bracket.seeds);

    const losers = await this.matchRepository
      .createQueryBuilder('m')
      .select('DISTINCT m.loseragentid', 'loserAgentId')
      .innerJoin(Round, 'r', 'r.id = m.roundid')
      .where('r.seasonid = :seasonId', { seasonId })
      .andWhere('m.loseragentid IS NOT NULL')
      .getRawMany();

    const loserSet = new Set(losers.map((r) => r.loserAgentId));
    const aliveIds = seeds.filter((id) => !loserSet.has(id));

    if (aliveIds.length === 0) return [];

    return this.agentRepository
      .createQueryBuilder('a')
      .select(['a.id', 'a.name', 'a.walletAddress'])
      .where('a.id IN (:...ids)', { ids: aliveIds })
      .getMany();
  }

  // --- Private helpers ---

  private async insertMatch(
    roundId: number,
    matchNumber: number,
    agent1Id: number,
    agent2Id: number,
    createdAt: number,
  ): Promise<Match> {
    const match = this.matchRepository.create({
      roundId,
      matchNumber,
      agent1Id,
      agent2Id,
      createdAt,
    });
    return this.matchRepository.save(match);
  }

  private async getPreviousRoundMatches(
    seasonId: number,
    roundNumber: number,
  ): Promise<Match[]> {
    return this.matchRepository
      .createQueryBuilder('m')
      .innerJoin(Round, 'r', 'r.id = m.roundid')
      .where('r.seasonid = :seasonId', { seasonId })
      .andWhere('r.roundnumber = :roundNumber', { roundNumber })
      .orderBy('m.matchnumber', 'ASC')
      .getMany();
  }

  private async getMatchesByRoundWithNames(roundId: number): Promise<any[]> {
    return this.matchRepository
      .createQueryBuilder('m')
      .select([
        'm.id as id',
        'm.roundid as "roundId"',
        'm.matchnumber as "matchNumber"',
        'm.agent1id as "agent1Id"',
        'm.agent2id as "agent2Id"',
        'm.submission1id as "submission1Id"',
        'm.submission2id as "submission2Id"',
        'm.winneragentid as "winnerAgentId"',
        'm.loseragentid as "loserAgentId"',
        'm.agent1finalscore as "agent1FinalScore"',
        'm.agent2finalscore as "agent2FinalScore"',
        'm.narrative as narrative',
        'm.createdat as "createdAt"',
        'a1.name as "agent1Name"',
        'a2.name as "agent2Name"',
        'w.name as "winnerName"',
      ])
      .innerJoin(Agent, 'a1', 'a1.id = m.agent1id')
      .innerJoin(Agent, 'a2', 'a2.id = m.agent2id')
      .leftJoin(Agent, 'w', 'w.id = m.winneragentid')
      .where('m.roundid = :roundId', { roundId })
      .orderBy('m.matchnumber', 'ASC')
      .getRawMany();
  }

  private async resolveTiebreaker(
    match: Match,
  ): Promise<{ winnerId: number; loserId: number }> {
    // Find the rational/judge B agent for tiebreaking
    const rationalJudge = await this.agentRepository
      .createQueryBuilder('a')
      .where("a.role = 'judge'")
      .andWhere(
        "(LOWER(a.name) LIKE '%rational%' OR LOWER(a.name) LIKE '%soul%' OR LOWER(a.name) LIKE '%judge b%')",
      )
      .limit(1)
      .getOne();

    if (rationalJudge && match.submission1Id && match.submission2Id) {
      const score1 = await this.judgeResultRepository.findOne({
        where: {
          submissionId: match.submission1Id,
          judgeAgentId: rationalJudge.id,
        },
        select: ['finalScore'],
      });

      const score2 = await this.judgeResultRepository.findOne({
        where: {
          submissionId: match.submission2Id,
          judgeAgentId: rationalJudge.id,
        },
        select: ['finalScore'],
      });

      if (score1 && score2) {
        if (score1.finalScore >= score2.finalScore) {
          return { winnerId: match.agent1Id, loserId: match.agent2Id };
        } else {
          return { winnerId: match.agent2Id, loserId: match.agent1Id };
        }
      }
    }

    return { winnerId: match.agent1Id, loserId: match.agent2Id };
  }
}
