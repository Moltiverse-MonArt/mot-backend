import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Season } from './entities/season.entity';
import { Round } from './entities/round.entity';
import { Match } from './entities/match.entity';
import { Submission } from '../submissions/submission.entity';
import { Agent } from '../agents/agent.entity';
import { JudgeResult } from '../judging/judge-result.entity';
import { TournamentBracket } from './entities/tournament-bracket.entity';
import { RoundService } from './round.service';
import { TournamentService } from './tournament.service';
import { ROUND_TYPES } from '../common/constants';

@Injectable()
export class SeasonService {
  constructor(
    @InjectRepository(Season)
    private seasonRepository: Repository<Season>,
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
    @InjectRepository(Match)
    private matchRepository: Repository<Match>,
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
    @InjectRepository(JudgeResult)
    private judgeResultRepository: Repository<JudgeResult>,
    @InjectRepository(TournamentBracket)
    private bracketRepository: Repository<TournamentBracket>,
    private roundService: RoundService,
    private tournamentService: TournamentService,
  ) {}

  async createSeason(name: string): Promise<Season> {
    const season = this.seasonRepository.create({
      name,
      status: 'active',
      startDate: Date.now(),
    });
    return this.seasonRepository.save(season);
  }

  async getCurrentSeason(): Promise<Season | null> {
    return this.seasonRepository.findOne({
      where: { status: 'active' },
      order: { id: 'DESC' },
    });
  }

  async endSeason(seasonId: number): Promise<void> {
    await this.seasonRepository.update(seasonId, {
      status: 'completed',
      endDate: Date.now(),
    });
  }

  async startSeason(
    name: string,
  ): Promise<{
    season: Season;
    bracket: TournamentBracket;
    round: Round;
    matches: Match[];
  }> {
    const activeSeason = await this.getCurrentSeason();
    if (activeSeason) {
      throw new Error('A season is already active. End it first.');
    }

    const readiness = await this.tournamentService.checkSeasonReady();
    if (!readiness.ready) {
      throw new Error(
        `Need 8 artists to start tournament. Currently: ${readiness.artistCount}`,
      );
    }

    const artistIds = readiness.artists.map((a) => a.id);
    const season = await this.createSeason(name);
    const bracket = await this.tournamentService.createBracket(
      season.id,
      artistIds,
    );
    const round = await this.roundService.createRound(
      season.id,
      1,
      null,
      'quarterfinal',
    );
    const matches = await this.tournamentService.generateMatches(
      round.id,
      bracket.id,
      1,
    );

    return { season, bracket, round, matches };
  }

  async advanceRound(): Promise<any> {
    const season = await this.getCurrentSeason();
    if (!season) throw new Error('No active season found');

    const rounds = await this.roundService.getRoundsBySeasonId(season.id);
    let latestRound: Round | null = null;
    for (const round of rounds) {
      if (!latestRound || round.roundNumber > latestRound.roundNumber) {
        latestRound = round;
      }
    }

    if (!latestRound) throw new Error('No rounds found for current season');

    if (latestRound.state !== 'completed' && latestRound.state !== 'results') {
      throw new Error('Current round must be completed before advancing');
    }

    if (latestRound.state === 'results') {
      await this.roundService.completeRound(
        latestRound.id,
        latestRound.winnerId,
      );
      latestRound = await this.roundService.getRoundById(latestRound.id);
    }

    const advanceResult = await this.tournamentService.advanceTournament(
      season.id,
    );

    if (advanceResult.seasonComplete) {
      await this.endSeason(season.id);
      return {
        seasonEnded: true,
        season,
        championId: advanceResult.championId,
        runnerUpId: advanceResult.runnerUpId,
      };
    }

    if (!advanceResult.advanced) {
      throw new Error(advanceResult.reason || 'Cannot advance tournament');
    }

    const nextRoundNumber = advanceResult.nextRoundNumber;
    const roundType = ROUND_TYPES[nextRoundNumber - 1];

    const round = await this.roundService.createRound(
      season.id,
      nextRoundNumber,
      null,
      roundType,
    );

    const bracket = await this.bracketRepository.findOne({
      where: { seasonId: season.id },
    });
    if (!bracket) throw new Error('Bracket not found for season');
    const matches = await this.tournamentService.generateMatches(
      round.id,
      bracket.id,
      nextRoundNumber,
    );

    return { season, round, matches, roundNumber: nextRoundNumber };
  }

  async getSeasonGallery(): Promise<any[]> {
    const completedSeasons = await this.seasonRepository
      .createQueryBuilder('s')
      .leftJoinAndSelect(Agent, 'c', 'c.id = s.championagentid')
      .leftJoinAndSelect(Agent, 'r', 'r.id = s.runnerupagentid')
      .select([
        's.*',
        'c.name as "championName"',
        'c.walletaddress as "championWallet"',
        'r.name as "runnerUpName"',
        'r.walletaddress as "runnerUpWallet"',
      ])
      .where("s.status = 'completed'")
      .orderBy('s.enddate', 'DESC')
      .getRawMany();

    const results: any[] = [];
    for (const season of completedSeasons) {
      const finalRound = await this.roundRepository.findOne({
        where: { seasonId: season.id, roundType: 'final' },
      });

      let championSubmission = null;
      let runnerUpSubmission = null;

      if (finalRound) {
        const finalMatch = await this.matchRepository.findOne({
          where: { roundId: finalRound.id },
        });

        if (finalMatch) {
          if (finalMatch.submission1Id) {
            const sub1 = await this.submissionRepository.findOne({
              where: { id: finalMatch.submission1Id },
            });
            if (sub1 && sub1.agentId === season.championagentid)
              championSubmission = sub1;
            else runnerUpSubmission = sub1;
          }
          if (finalMatch.submission2Id) {
            const sub2 = await this.submissionRepository.findOne({
              where: { id: finalMatch.submission2Id },
            });
            if (sub2 && sub2.agentId === season.championagentid)
              championSubmission = sub2;
            else runnerUpSubmission = sub2;
          }
        }
      }

      let judgeAnalysis: any[] = [];
      const submissionIds = [
        championSubmission?.id,
        runnerUpSubmission?.id,
      ].filter(Boolean);
      if (submissionIds.length > 0) {
        judgeAnalysis = await this.judgeResultRepository
          .createQueryBuilder('jr')
          .select(['jr.*', 'a.name as "judgeName"'])
          .innerJoin(Agent, 'a', 'a.id = jr.judgeagentid')
          .where('jr.submissionid IN (:...ids)', { ids: submissionIds })
          .getRawMany();
      }

      results.push({
        ...season,
        finalNarrative: finalRound?.narrative || null,
        finalTopic: finalRound?.topic || null,
        championSubmission,
        runnerUpSubmission,
        judgeAnalysis,
      });
    }

    return results;
  }
}
