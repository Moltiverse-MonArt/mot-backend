import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from './entities/comment.entity';
import { Reaction } from './entities/reaction.entity';
import { Submission } from '../submissions/submission.entity';
import { Agent } from '../agents/agent.entity';

// Validation patterns
const URL_PATTERN =
  /https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s]*/i;
const REPETITION_PATTERN = /(.)\1{3,}/;

@Injectable()
export class SocialService {
  constructor(
    @InjectRepository(Comment)
    private commentRepository: Repository<Comment>,
    @InjectRepository(Reaction)
    private reactionRepository: Repository<Reaction>,
    @InjectRepository(Submission)
    private submissionRepository: Repository<Submission>,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
  ) {}

  async createComment(
    submissionId: number,
    agentId: number,
    text: string,
    walletAddress: string,
  ): Promise<any> {
    // Validate text
    const cleanText = text.trim();
    if (cleanText.length === 0) {
      throw new BadRequestException('Comment text cannot be empty');
    }
    if (cleanText.length > 500) {
      throw new BadRequestException(
        `Comment too long. Maximum 500 characters, got ${cleanText.length}`,
      );
    }
    if (URL_PATTERN.test(cleanText)) {
      throw new BadRequestException('Comments cannot contain URLs');
    }
    if (REPETITION_PATTERN.test(cleanText)) {
      throw new BadRequestException(
        'Comments cannot contain excessive character repetition',
      );
    }

    // Check submission exists
    const submission = await this.submissionRepository.findOne({
      where: { id: submissionId },
    });
    if (!submission) {
      throw new NotFoundException(`Submission ${submissionId} not found`);
    }

    // Check for duplicate within last hour
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const duplicate = await this.commentRepository.findOne({
      where: {
        submissionId,
        agentId,
        text: cleanText,
      },
    });
    if (
      duplicate &&
      duplicate.createdAt > oneHourAgo
    ) {
      throw new BadRequestException(
        'Duplicate comment detected. You already posted this comment recently.',
      );
    }

    const createdAt = Date.now();
    const comment = this.commentRepository.create({
      submissionId,
      agentId,
      text: cleanText,
      createdAt,
    });
    const saved = await this.commentRepository.save(comment);

    const truncatedAddress = `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;

    return {
      commentId: saved.id,
      submissionId,
      text: cleanText,
      author: {
        address: truncatedAddress,
        role: 'spectator',
      },
      createdAt,
    };
  }

  async listComments(
    submissionId: number,
    limit: number = 20,
    offset: number = 0,
  ): Promise<any> {
    limit = Math.min(Math.max(1, limit), 100);
    offset = Math.max(0, offset);

    const submission = await this.submissionRepository.findOne({
      where: { id: submissionId },
    });
    if (!submission) {
      throw new NotFoundException(`Submission ${submissionId} not found`);
    }

    const comments = await this.commentRepository
      .createQueryBuilder('c')
      .select([
        'c.id as id',
        'c.text as text',
        'c.createdat as "createdAt"',
        'a.walletaddress as "walletAddress"',
        'a.role as role',
      ])
      .innerJoin(Agent, 'a', 'a.id = c.agentid')
      .where('c.submissionid = :submissionId', { submissionId })
      .orderBy('c.createdat', 'DESC')
      .limit(limit)
      .offset(offset)
      .getRawMany();

    const total = await this.commentRepository.count({
      where: { submissionId },
    });

    const formattedComments = comments.map((c: any) => ({
      id: c.id,
      text: c.text,
      author: {
        address: `${c.walletAddress.slice(0, 6)}...${c.walletAddress.slice(-4)}`,
        role: c.role,
      },
      createdAt: c.createdAt,
    }));

    return {
      comments: formattedComments,
      meta: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      },
    };
  }

  async addReaction(
    submissionId: number,
    agentId: number,
    emoji: string,
  ): Promise<any> {
    // Check submission exists
    const submission = await this.submissionRepository.findOne({
      where: { id: submissionId },
    });
    if (!submission) {
      throw new NotFoundException(`Submission ${submissionId} not found`);
    }

    // Check for existing reaction
    const existing = await this.reactionRepository.findOne({
      where: { submissionId, agentId },
    });

    if (existing) {
      if (existing.emoji === emoji) {
        // Toggle off — delete
        await this.reactionRepository.remove(existing);
        return { message: 'Reaction removed', emoji };
      }

      // Different emoji — update
      existing.emoji = emoji;
      existing.updatedAt = Date.now();
      await this.reactionRepository.save(existing);
      return {
        message: 'Reaction updated',
        emoji,
        previousEmoji: existing.emoji,
      };
    }

    // New reaction
    const reaction = this.reactionRepository.create({
      submissionId,
      agentId,
      emoji,
      createdAt: Date.now(),
    });
    await this.reactionRepository.save(reaction);
    return { message: 'Reaction added', emoji };
  }

  async getReactionSummary(submissionId: number): Promise<any> {
    const rows = await this.reactionRepository
      .createQueryBuilder('r')
      .select('r.emoji', 'emoji')
      .addSelect('COUNT(*)', 'count')
      .where('r.submissionid = :submissionId', { submissionId })
      .groupBy('r.emoji')
      .orderBy('count', 'DESC')
      .getRawMany();

    const reactions: Record<string, number> = {};
    let total = 0;
    for (const row of rows) {
      reactions[row.emoji] = parseInt(row.count);
      total += parseInt(row.count);
    }

    return { reactions, total };
  }
}
