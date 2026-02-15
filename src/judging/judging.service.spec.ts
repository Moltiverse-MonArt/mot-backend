import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';
import { JudgingService } from './judging.service';
import { JudgeResult } from './judge-result.entity';
import { Submission } from '../submissions/submission.entity';
import { Agent } from '../agents/agent.entity';

describe('JudgingService', () => {
  let service: JudgingService;
  let mockJudgeResultRepo: any;
  let mockSubmissionRepo: any;
  let mockAgentRepo: any;

  beforeEach(async () => {
    mockJudgeResultRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    mockSubmissionRepo = {
      createQueryBuilder: jest.fn(),
    };

    mockAgentRepo = {
      count: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JudgingService,
        {
          provide: getRepositoryToken(JudgeResult),
          useValue: mockJudgeResultRepo,
        },
        {
          provide: getRepositoryToken(Submission),
          useValue: mockSubmissionRepo,
        },
        {
          provide: getRepositoryToken(Agent),
          useValue: mockAgentRepo,
        },
      ],
    }).compile();

    service = module.get<JudgingService>(JudgingService);
  });

  describe('submitScore', () => {
    it('should reject empty scores object', async () => {
      await expect(
        service.submitScore(
          { roundId: 1, submissionId: 1, scores: {} },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject score values outside 0-10 range', async () => {
      await expect(
        service.submitScore(
          {
            roundId: 1,
            submissionId: 1,
            scores: { composition: 11 },
          },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should calculate finalScore as average', async () => {
      mockJudgeResultRepo.findOne.mockResolvedValue(null);
      mockJudgeResultRepo.create.mockImplementation((data: any) => data);
      mockJudgeResultRepo.save.mockResolvedValue(undefined);
      mockAgentRepo.count.mockResolvedValue(2);

      // Mock the query builder chain for count
      const qb = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ count: '1' }),
      };
      mockJudgeResultRepo.createQueryBuilder.mockReturnValue(qb);

      // Mock submissions query builder for roundFullyScored check
      const subQb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
      };
      mockSubmissionRepo.createQueryBuilder.mockReturnValue(subQb);

      const result = await service.submitScore(
        {
          roundId: 1,
          submissionId: 1,
          scores: { composition: 8, detail: 6, color: 10, technique: 8 },
        },
        1,
      );

      expect(result.wasInserted).toBe(true);
      expect(result.finalScore).toBe(8); // (8+6+10+8)/4 = 8
    });

    it('should be idempotent — return wasInserted false on duplicate', async () => {
      mockJudgeResultRepo.findOne.mockResolvedValue({
        id: 1,
        finalScore: 7.5,
      });
      mockAgentRepo.count.mockResolvedValue(2);

      const qb = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ count: '1' }),
      };
      mockJudgeResultRepo.createQueryBuilder.mockReturnValue(qb);

      const subQb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
      };
      mockSubmissionRepo.createQueryBuilder.mockReturnValue(subQb);

      const result = await service.submitScore(
        { roundId: 1, submissionId: 1, scores: { a: 5 } },
        1,
      );

      expect(result.wasInserted).toBe(false);
      expect(mockJudgeResultRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('getScoresByRound', () => {
    it('should return scored submission IDs', async () => {
      mockJudgeResultRepo.find.mockResolvedValue([
        { submissionId: 1 },
        { submissionId: 2 },
      ]);

      const result = await service.getScoresByRound(1, 1);
      expect(result).toEqual([1, 2]);
    });
  });
});
