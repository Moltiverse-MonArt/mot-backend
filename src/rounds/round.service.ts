import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import { Round } from './entities/round.entity';
import { ROUND_DURATIONS } from '../common/constants';

@Injectable()
export class RoundService {
  constructor(
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
  ) {}

  async createRound(
    seasonId: number,
    roundNumber: number,
    topic: string | null,
    roundType: string = 'quarterfinal',
  ): Promise<Round> {
    const round = this.roundRepository.create({
      seasonId,
      roundNumber,
      roundType,
      topic,
      state: 'created',
      createdAt: Date.now(),
    });
    return this.roundRepository.save(round);
  }

  async getCurrentRound(): Promise<Round | null> {
    return this.roundRepository.findOne({
      where: { state: Not('completed') },
      order: { id: 'DESC' },
    });
  }

  async getRoundById(roundId: number): Promise<Round | null> {
    return this.roundRepository.findOne({ where: { id: roundId } });
  }

  async startSubmissionPhase(roundId: number): Promise<Round> {
    const submissionDeadline = Date.now() + ROUND_DURATIONS.submission;
    await this.roundRepository.update(roundId, {
      state: 'submission',
      submissionDeadline,
    });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async transitionToBetting(roundId: number): Promise<Round> {
    const bettingDeadline = Date.now() + ROUND_DURATIONS.betting;
    await this.roundRepository.update(roundId, {
      state: 'betting',
      bettingDeadline,
    });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async transitionToJudging(roundId: number): Promise<Round> {
    const judgingDeadline = Date.now() + ROUND_DURATIONS.judging;
    await this.roundRepository.update(roundId, {
      state: 'judging',
      judgingDeadline,
    });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async transitionToResults(roundId: number): Promise<Round> {
    await this.roundRepository.update(roundId, { state: 'results' });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async completeRound(
    roundId: number,
    winnerId: number | null,
  ): Promise<Round> {
    await this.roundRepository.update(roundId, {
      state: 'completed',
      winnerId,
    });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async getRoundsBySeasonId(seasonId: number): Promise<Round[]> {
    return this.roundRepository.find({
      where: { seasonId },
      order: { roundNumber: 'ASC' },
    });
  }

  async updateTopic(roundId: number, topic: string): Promise<Round> {
    await this.roundRepository.update(roundId, { topic });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async updateNarrative(roundId: number, narrative: string): Promise<Round> {
    await this.roundRepository.update(roundId, { narrative });
    return this.getRoundById(roundId) as Promise<Round>;
  }

  async getCompletedRoundTopics(seasonId: number): Promise<string[]> {
    const rows = await this.roundRepository.find({
      where: { seasonId, state: 'completed' },
      order: { roundNumber: 'ASC' },
      select: ['topic'],
    });
    return rows.map((r) => r.topic).filter((t): t is string => t !== null);
  }
}
