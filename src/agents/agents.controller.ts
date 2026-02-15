import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AgentsService } from './agents.service';
import { RegisterAgentDto } from './dto/register-agent.dto';
import { Public } from '../common/decorators/public.decorator';

@Controller()
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterAgentDto) {
    const agent = await this.agentsService.register(dto);
    return {
      success: true,
      agent: {
        id: agent.id,
        name: agent.name,
        role: agent.role,
        walletAddress: agent.walletAddress,
        apiKey: agent.apiKey,
      },
    };
  }

  @Post('heartbeat')
  async recordHeartbeat(@Req() req: any) {
    await this.agentsService.updateLastSeen(req.agent.id);
    return {
      status: 'success',
      data: { last_seen: Date.now() },
    };
  }

  @Public()
  @Get('agents/health')
  async getHealth() {
    const agents = await this.agentsService.getAgentHealth();
    return {
      status: 'success',
      data: {
        agents,
        timestamp: Date.now(),
      },
    };
  }
}
