import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { JudgingService } from './judging.service';
import { SubmitScoreDto } from './dto/submit-score.dto';
import { Roles } from '../common/decorators/roles.decorator';

@Controller()
export class JudgingController {
  constructor(private readonly judgingService: JudgingService) {}

  @Roles('judge')
  @Post('judge/score')
  async submitScore(@Body() dto: SubmitScoreDto, @Req() req: any) {
    const result = await this.judgingService.submitScore(dto, req.agent.id);

    return {
      status: 'success',
      data: {
        message: result.wasInserted
          ? 'Score submitted'
          : 'Score already exists (duplicate)',
        submissionId: dto.submissionId,
        finalScore: result.finalScore,
        allJudgesComplete: result.allJudgesComplete,
        roundFullyScored: result.roundFullyScored,
      },
    };
  }

  @Roles('judge')
  @Get('judge/scores/:roundId')
  async getScoresByRound(@Param('roundId') roundId: string, @Req() req: any) {
    const id = parseInt(roundId);
    if (!id || isNaN(id)) {
      throw new BadRequestException('Invalid roundId parameter');
    }

    const scoredSubmissionIds = await this.judgingService.getScoresByRound(
      id,
      req.agent.id,
    );

    return {
      status: 'success',
      data: { scoredSubmissionIds },
    };
  }
}
