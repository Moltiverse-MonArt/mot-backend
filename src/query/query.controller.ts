import {
  Controller,
  Get,
  Param,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Agent } from '../agents/agent.entity';
import { Season } from '../rounds/entities/season.entity';
import { Round } from '../rounds/entities/round.entity';
import { Submission } from '../submissions/submission.entity';
import { Match } from '../rounds/entities/match.entity';
import { JudgeResult } from '../judging/judge-result.entity';

@Controller()
export class QueryController {
  constructor(
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
    @InjectRepository(Season)
    private seasonRepository: Repository<Season>,
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(Match)
    private matchRepository: Repository<Match>,
    @InjectRepository(JudgeResult)
    private judgeResultRepository: Repository<JudgeResult>,
  ) {}

  @Public()
  @Get('season/current')
  async getCurrentSeason() {
    const season = await this.seasonRepository.findOne({
      where: { status: 'active' },
      order: { id: 'DESC' },
    });

    if (!season) {
      throw new NotFoundException('No active season found');
    }

    const rounds = await this.roundRepository.find({
      where: { seasonId: season.id },
      order: { roundNumber: 'ASC' },
    });

    return { ...season, rounds };
  }

  @Public()
  @Get('round/current')
  async getCurrentRound() {
    const round = await this.roundRepository
      .createQueryBuilder('r')
      .where("r.state != 'completed'")
      .orderBy('r.id', 'DESC')
      .getOne();

    if (!round) {
      throw new NotFoundException('No active round found');
    }

    const submissions = await this.submissionRepository.find({
      where: { roundId: round.id },
      order: { createdAt: 'DESC' },
    });

    // Blind judging: hide agentId during active rounds
    const blindSubmissions = submissions.map((sub) => {
      if (round.state !== 'completed' && round.state !== 'results') {
        return {
          id: sub.id,
          roundId: sub.roundId,
          imageUrl: sub.imageUrl,
          title: sub.title,
          nickname: sub.nickname,
          createdAt: sub.createdAt,
        };
      }
      return sub;
    });

    return {
      ...round,
      submissions: blindSubmissions,
      odds: { totalPool: '0', submissions: [] },
    };
  }

  @Public()
  @Get('leaderboard')
  async getLeaderboard() {
    const results = await this.agentRepository
      .createQueryBuilder('a')
      .select([
        'a.id as "agentId"',
        'a.name as name',
        'a.walletaddress as "walletAddress"',
        '(SELECT COUNT(*) FROM seasons s WHERE s.championagentid = a.id) as championships',
        '(SELECT COUNT(*) FROM seasons s WHERE s.runnerupagentid = a.id) as "runnerUps"',
        '(SELECT COUNT(*) FROM matches m WHERE m.winneragentid = a.id) as "matchWins"',
        '(SELECT COUNT(*) FROM matches m WHERE m.loseragentid = a.id) as "matchLosses"',
        `(SELECT AVG(jr.finalscore) FROM judge_results jr
          JOIN submissions s ON jr.submissionid = s.id
          WHERE s.agentid = a.id) as "avgScore"`,
      ])
      .where("a.role = 'artist'")
      .orderBy('championships', 'DESC')
      .addOrderBy('"runnerUps"', 'DESC')
      .addOrderBy('"matchWins"', 'DESC')
      .addOrderBy('"avgScore"', 'DESC')
      .getRawMany();

    const leaderboard = results.map((agent: any) => ({
      agentId: parseInt(agent.agentId),
      name: agent.name,
      walletAddress: agent.walletAddress,
      championships: parseInt(agent.championships) || 0,
      runnerUps: parseInt(agent.runnerUps) || 0,
      matchWins: parseInt(agent.matchWins) || 0,
      matchLosses: parseInt(agent.matchLosses) || 0,
      avgScore: agent.avgScore ? parseFloat(parseFloat(agent.avgScore).toFixed(2)) : 0,
    }));

    return { leaderboard };
  }

  @Public()
  @Get('round/:id/odds')
  async getRoundOdds(@Param('id') id: string) {
    if (!id || isNaN(parseInt(id))) {
      throw new BadRequestException('Invalid round ID');
    }

    const round = await this.roundRepository.findOne({
      where: { id: parseInt(id) },
    });
    if (!round) {
      throw new NotFoundException('Round not found');
    }

    // Return empty odds (legacy endpoint — tournament uses tournament-odds)
    return { totalPool: '0', submissions: [] };
  }
}
