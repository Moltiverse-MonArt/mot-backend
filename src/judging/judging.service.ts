import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JudgeResult } from './judge-result.entity';
import { Submission } from '../submissions/submission.entity';
import { Agent } from '../agents/agent.entity';
import { SubmitScoreDto } from './dto/submit-score.dto';

@Injectable()
export class JudgingService {
  constructor(
    @InjectRepository(JudgeResult)
    private judgeResultRepository: Repository<JudgeResult>,
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
  ) {}

  async submitScore(
    dto: SubmitScoreDto,
    judgeId: number,
  ): Promise<{
    wasInserted: boolean;
    finalScore: number;
    allJudgesComplete: boolean;
    roundFullyScored: boolean;
  }> {
    // Validate scores
    const scoreValues = Object.values(dto.scores);
    const scoreKeys = Object.keys(dto.scores);

    if (scoreKeys.length === 0) {
      throw new BadRequestException('Scores object cannot be empty');
    }

    for (const value of scoreValues) {
      if (typeof value !== 'number' || value < 0 || value > 10) {
        throw new BadRequestException(
          'All score values must be numbers between 0 and 10',
        );
      }
    }

    const finalScore =
      scoreValues.reduce((sum, v) => sum + v, 0) / scoreKeys.length;

    // Check for existing score (idempotent)
    const existing = await this.judgeResultRepository.findOne({
      where: {
        roundId: dto.roundId,
        submissionId: dto.submissionId,
        judgeAgentId: judgeId,
      },
    });

    let wasInserted = false;
    if (!existing) {
      const judgeResult = this.judgeResultRepository.create({
        roundId: dto.roundId,
        submissionId: dto.submissionId,
        judgeAgentId: judgeId,
        scores: JSON.stringify(dto.scores),
        commentary: dto.commentary || null,
        finalScore,
        createdAt: Date.now(),
      });
      await this.judgeResultRepository.save(judgeResult);
      wasInserted = true;
    }

    // Auto-finalization check
    const totalJudgeCount = await this.agentRepository.count({
      where: { role: 'judge' },
    });

    const scoredJudgeCount = await this.judgeResultRepository
      .createQueryBuilder('jr')
      .select('COUNT(DISTINCT jr.judgeagentid)', 'count')
      .where('jr.roundid = :roundId', { roundId: dto.roundId })
      .andWhere('jr.submissionid = :submissionId', {
        submissionId: dto.submissionId,
      })
      .getRawOne()
      .then((r) => parseInt(r.count));

    const allJudgesComplete = scoredJudgeCount >= totalJudgeCount;

    let roundFullyScored = false;
    if (allJudgesComplete) {
      const unscoredSubmissions = await this.submissionRepository
        .createQueryBuilder('s')
        .where('s.roundid = :roundId', { roundId: dto.roundId })
        .andWhere(
          `s.id NOT IN (
            SELECT jr.submissionid FROM judge_results jr
            WHERE jr.roundid = :roundId
            GROUP BY jr.submissionid
            HAVING COUNT(DISTINCT jr.judgeagentid) >= :judgeCount
          )`,
          { roundId: dto.roundId, judgeCount: totalJudgeCount },
        )
        .getCount();
      roundFullyScored = unscoredSubmissions === 0;
    }

    return { wasInserted, finalScore, allJudgesComplete, roundFullyScored };
  }

  async getScoresByRound(
    roundId: number,
    judgeId: number,
  ): Promise<number[]> {
    const results = await this.judgeResultRepository.find({
      where: { roundId, judgeAgentId: judgeId },
      select: ['submissionId'],
    });
    return results.map((r) => r.submissionId);
  }
}
