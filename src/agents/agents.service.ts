import { Injectable, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Agent } from './agent.entity';
import { RegisterAgentDto } from './dto/register-agent.dto';
import { HEALTH_THRESHOLD } from '../common/constants';

@Injectable()
export class AgentsService {
  constructor(
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
  ) {}

  async register(dto: RegisterAgentDto): Promise<Agent> {
    // Check for existing wallet
    const existing = await this.agentRepository.findOne({
      where: { walletAddress: dto.walletAddress },
    });
    if (existing) {
      throw new ConflictException('Wallet address already registered');
    }

    const apiKey = 'aw_' + crypto.randomBytes(32).toString('hex');
    const createdAt = Date.now();

    const agent = this.agentRepository.create({
      name: dto.name,
      role: dto.role,
      walletAddress: dto.walletAddress,
      apiKey,
      createdAt,
    });

    return this.agentRepository.save(agent);
  }

  async updateLastSeen(agentId: number): Promise<void> {
    await this.agentRepository.update(agentId, { last_seen: Date.now() });
  }

  async getAgentHealth(): Promise<any[]> {
    const agents = await this.agentRepository.find({
      where: [{ role: 'mc' }, { role: 'judge' }, { role: 'artist' }],
      order: { role: 'ASC', name: 'ASC' },
      select: ['id', 'name', 'role', 'last_seen'],
    });

    const now = Date.now();

    return agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      role: agent.role,
      last_seen: agent.last_seen,
      status:
        agent.last_seen && now - agent.last_seen <= HEALTH_THRESHOLD
          ? 'healthy'
          : 'unhealthy',
      isHealthy: !!(
        agent.last_seen && now - agent.last_seen <= HEALTH_THRESHOLD
      ),
      offline_seconds: agent.last_seen
        ? Math.floor((now - agent.last_seen) / 1000)
        : null,
    }));
  }

  async getAgentById(id: number): Promise<Agent | null> {
    return this.agentRepository.findOne({ where: { id } });
  }

  async getAgentByWallet(walletAddress: string): Promise<Agent | null> {
    return this.agentRepository.findOne({ where: { walletAddress } });
  }
}
