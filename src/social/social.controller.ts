import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SocialService } from './social.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { AddReactionDto } from './dto/add-reaction.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@Controller()
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  @Roles('spectator')
  @Post('submissions/:id/comments')
  @HttpCode(HttpStatus.CREATED)
  async createComment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
    @Req() req: any,
  ) {
    const submissionId = parseInt(id);
    const result = await this.socialService.createComment(
      submissionId,
      req.agent.id,
      dto.text,
      req.agent.walletAddress,
    );
    return { status: 'success', data: result };
  }

  @Public()
  @Get('submissions/:id/comments')
  async listComments(
    @Param('id') id: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const submissionId = parseInt(id);
    const result = await this.socialService.listComments(
      submissionId,
      limit ? parseInt(limit) : 20,
      offset ? parseInt(offset) : 0,
    );
    return { status: 'success', data: result };
  }

  @Roles('spectator')
  @Post('submissions/:id/reactions')
  async addReaction(
    @Param('id') id: string,
    @Body() dto: AddReactionDto,
    @Req() req: any,
  ) {
    const submissionId = parseInt(id);
    const result = await this.socialService.addReaction(
      submissionId,
      req.agent.id,
      dto.emoji,
    );

    return { status: 'success', data: result };
  }

  @Public()
  @Get('submissions/:id/reactions/summary')
  async getReactionSummary(@Param('id') id: string) {
    const submissionId = parseInt(id);
    const result = await this.socialService.getReactionSummary(submissionId);
    return { status: 'success', data: result };
  }
}
