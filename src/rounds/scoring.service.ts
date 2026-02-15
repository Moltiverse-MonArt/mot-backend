import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Match } from './entities/match.entity';
import { JudgeResult } from '../judging/judge-result.entity';
import { Submission } from '../submissions/submission.entity';
import { Agent } from '../agents/agent.entity';

@Injectable()
export class ScoringService {
  constructor(
    @InjectRepository(Match)
    private matchRepository: Repository<Match>,
    @InjectRepository(JudgeResult)
    private judgeResultRepository: Repository<JudgeResult>,
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
  ) {}

  async calculateMatchResult(
    matchId: number,
  ): Promise<{ matchId: number; agent1Score: number | null; agent2Score: number | null }> {
    const match = await this.matchRepository.findOne({
      where: { id: matchId },
    });
    if (!match) throw new Error('Match not found');

    let agent1Score: number | null = null;
    let agent2Score: number | null = null;

    if (match.submission1Id) {
      const result = await this.judgeResultRepository
        .createQueryBuilder('jr')
        .select('AVG(jr.finalscore)', 'avgScore')
        .where('jr.submissionid = :id', { id: match.submission1Id })
        .getRawOne();
      agent1Score = result?.avgScore ?? null;
    }

    if (match.submission2Id) {
      const result = await this.judgeResultRepository
        .createQueryBuilder('jr')
        .select('AVG(jr.finalscore)', 'avgScore')
        .where('jr.submissionid = :id', { id: match.submission2Id })
        .getRawOne();
      agent2Score = result?.avgScore ?? null;
    }

    return { matchId, agent1Score, agent2Score };
  }

  async isMatchFullyScored(matchId: number): Promise<boolean> {
    const match = await this.matchRepository.findOne({
      where: { id: matchId },
    });
    if (!match) return false;

    const judgeCountResult = await this.agentRepository.count({
      where: { role: 'judge' },
    });

    const submissionIds = [match.submission1Id, match.submission2Id].filter(
      (id): id is number => id !== null,
    );
    if (submissionIds.length === 0) return true;

    for (const subId of submissionIds) {
      const scoreCount = await this.judgeResultRepository.count({
        where: { submissionId: subId },
      });
      if (scoreCount < judgeCountResult) return false;
    }

    return true;
  }

  async getResultsByRound(roundId: number): Promise<any[]> {
    const rows = await this.judgeResultRepository
      .createQueryBuilder('jr')
      .select([
        'jr.*',
        's.nickname as nickname',
        'a.name as "judgeName"',
      ])
      .innerJoin(Submission, 's', 's.id = jr.submissionid')
      .innerJoin(Agent, 'a', 'a.id = jr.judgeagentid')
      .where('jr.roundid = :roundId', { roundId })
      .orderBy('jr.submissionid', 'ASC')
      .addOrderBy('jr.judgeagentid', 'ASC')
      .getRawMany();

    const grouped: Record<number, any> = {};
    rows.forEach((row) => {
      const subId = row.submissionid;
      if (!grouped[subId]) {
        grouped[subId] = {
          submissionId: subId,
          nickname: row.nickname,
          judges: [],
        };
      }
      grouped[subId].judges.push({
        judgeAgentId: row.judgeagentid,
        judgeName: row.judgeName,
        scores: JSON.parse(row.scores),
        commentary: row.commentary,
        finalScore: row.finalscore,
      });
    });

    return Object.values(grouped);
  }
}
