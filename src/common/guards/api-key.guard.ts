import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Agent } from '../../agents/agent.entity';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectRepository(Agent)
    private agentRepository: Repository<Agent>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'];

    if (isPublic && !apiKey) {
      return true;
    }

    if (!apiKey) {
      throw new UnauthorizedException('API key required');
    }

    const agent = await this.agentRepository.findOne({
      where: { apiKey },
      select: ['id', 'name', 'role', 'walletAddress'],
    });

    if (!agent) {
      throw new UnauthorizedException('Invalid API key');
    }

    request.agent = agent;
    return true;
  }
}
