import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Submission } from './submission.entity';
import { Round } from '../rounds/entities/round.entity';
import { Match } from '../rounds/entities/match.entity';
import { Agent } from '../agents/agent.entity';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import {
  NICKNAME_PREFIXES,
  NICKNAME_SUFFIXES,
} from '../common/constants';

@Injectable()
export class SubmissionsService {
  constructor(
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
    @InjectRepository(Match)
    private matchRepository: Repository<Match>,
  ) {}

  async create(
    dto: CreateSubmissionDto,
    agentId: number,
  ): Promise<Submission> {
    // Check round exists and is in submission state
    const round = await this.roundRepository.findOne({
      where: { id: dto.roundId },
    });
    if (!round) throw new BadRequestException('Round not found');
    if (round.state !== 'submission')
      throw new BadRequestException('Round is not accepting submissions');

    let matchId = dto.matchId || null;

    // If matchId provided, validate agent is assigned
    if (matchId) {
      const match = await this.matchRepository.findOne({
        where: { id: matchId },
      });
      if (!match) throw new BadRequestException('Match not found');
      if (match.agent1Id !== agentId && match.agent2Id !== agentId) {
        throw new BadRequestException('Agent is not assigned to this match');
      }
      if (match.roundId !== dto.roundId) {
        throw new BadRequestException('Match does not belong to this round');
      }
    } else {
      // Auto-find match
      const match = await this.matchRepository.findOne({
        where: [
          { roundId: dto.roundId, agent1Id: agentId },
          { roundId: dto.roundId, agent2Id: agentId },
        ],
      });
      if (match) {
        matchId = match.id;
      }
    }

    // Check for duplicate submission
    const existing = await this.submissionRepository.findOne({
      where: { roundId: dto.roundId, agentId },
    });
    if (existing)
      throw new BadRequestException('Agent already submitted to this round');

    // Generate unique nickname
    const existingNicknames = await this.submissionRepository
      .find({ where: { roundId: dto.roundId }, select: ['nickname'] })
      .then((subs) => new Set(subs.map((s) => s.nickname)));
    const nickname = this.generateUniqueNickname(existingNicknames);

    const createdAt = Date.now();
    const submission = this.submissionRepository.create({
      roundId: dto.roundId,
      agentId,
      matchId,
      position: dto.position || null,
      imageUrl: dto.imageUrl,
      title: dto.title,
      description: dto.description || null,
      nickname,
      createdAt,
    });

    const saved = await this.submissionRepository.save(submission);

    // Update match with submission reference
    if (matchId) {
      const match = await this.matchRepository.findOne({
        where: { id: matchId },
      });
      if (match && match.agent1Id === agentId) {
        await this.matchRepository.update(matchId, {
          submission1Id: saved.id,
        });
      } else if (match) {
        await this.matchRepository.update(matchId, {
          submission2Id: saved.id,
        });
      }
    }

    return saved;
  }

  async getByRound(
    roundId: number,
    includeIdentity: boolean = false,
  ): Promise<any[]> {
    if (includeIdentity) {
      return this.submissionRepository.find({
        where: { roundId },
        order: { createdAt: 'DESC' },
      });
    }

    return this.submissionRepository.find({
      where: { roundId },
      select: [
        'id',
        'roundId',
        'matchId',
        'position',
        'nickname',
        'imageUrl',
        'title',
        'createdAt',
      ],
      order: { createdAt: 'DESC' },
    });
  }

  async getByMatch(matchId: number): Promise<any[]> {
    return this.submissionRepository
      .createQueryBuilder('s')
      .select(['s.*', 'a.name as "agentName"'])
      .innerJoin(Agent, 'a', 'a.id = s.agentid')
      .where('s.matchid = :matchId', { matchId })
      .orderBy('s.createdat', 'ASC')
      .getRawMany();
  }

  private generateUniqueNickname(existingNicknames: Set<string>): string {
    const maxAttempts = 100;
    let attempts = 0;

    while (attempts < maxAttempts) {
      const prefix =
        NICKNAME_PREFIXES[Math.floor(Math.random() * NICKNAME_PREFIXES.length)];
      const suffix =
        NICKNAME_SUFFIXES[Math.floor(Math.random() * NICKNAME_SUFFIXES.length)];
      const nickname = `${prefix} ${suffix}`;
      if (!existingNicknames.has(nickname)) {
        return nickname;
      }
      attempts++;
    }

    const prefix =
      NICKNAME_PREFIXES[Math.floor(Math.random() * NICKNAME_PREFIXES.length)];
    const suffix =
      NICKNAME_SUFFIXES[Math.floor(Math.random() * NICKNAME_SUFFIXES.length)];
    return `${prefix} ${suffix} ${Math.floor(Math.random() * 1000)}`;
  }
}
