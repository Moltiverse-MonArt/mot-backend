import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException } from '@nestjs/common';
import { AgentsService } from './agents.service';
import { Agent } from './agent.entity';

describe('AgentsService', () => {
  let service: AgentsService;
  let mockRepository: any;

  beforeEach(async () => {
    mockRepository = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgentsService,
        {
          provide: getRepositoryToken(Agent),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<AgentsService>(AgentsService);
  });

  describe('register', () => {
    it('should register a new agent with generated API key', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockImplementation((data: any) => ({
        ...data,
        id: 1,
      }));
      mockRepository.save.mockImplementation((agent: any) =>
        Promise.resolve(agent),
      );

      const result = await service.register({
        name: 'TestAgent',
        role: 'artist',
        walletAddress: '0x' + '1'.repeat(40),
      });

      expect(result.name).toBe('TestAgent');
      expect(result.role).toBe('artist');
      expect(result.apiKey).toMatch(/^aw_/);
      expect(result.apiKey.length).toBe(67); // 'aw_' + 64 hex chars
    });

    it('should throw ConflictException for duplicate wallet', async () => {
      mockRepository.findOne.mockResolvedValue({ id: 1 });

      await expect(
        service.register({
          name: 'DupAgent',
          role: 'artist',
          walletAddress: '0x' + '1'.repeat(40),
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateLastSeen', () => {
    it('should update last_seen timestamp', async () => {
      mockRepository.update.mockResolvedValue({ affected: 1 });

      await service.updateLastSeen(1);

      expect(mockRepository.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ last_seen: expect.any(Number) }),
      );
    });
  });

  describe('getAgentHealth', () => {
    it('should return health status for mc, judge, artist agents', async () => {
      const now = Date.now();
      mockRepository.find.mockResolvedValue([
        { id: 1, name: 'MC', role: 'mc', last_seen: now - 10000 },
        { id: 2, name: 'Judge', role: 'judge', last_seen: now - 120000 },
        { id: 3, name: 'Artist', role: 'artist', last_seen: null },
      ]);

      const result = await service.getAgentHealth();

      expect(result).toHaveLength(3);
      expect(result[0].status).toBe('healthy');
      expect(result[0].isHealthy).toBe(true);
      expect(result[1].status).toBe('unhealthy');
      expect(result[1].isHealthy).toBe(false);
      expect(result[2].status).toBe('unhealthy');
      expect(result[2].offline_seconds).toBeNull();
    });
  });
});
