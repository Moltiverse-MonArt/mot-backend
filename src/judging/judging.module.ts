import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JudgeResult } from './judge-result.entity';
import { Submission } from '../submissions/submission.entity';
import { Agent } from '../agents/agent.entity';
import { JudgingService } from './judging.service';
import { JudgingController } from './judging.controller';

@Module({
  imports: [TypeOrmModule.forFeature([JudgeResult, Submission, Agent])],
  controllers: [JudgingController],
  providers: [JudgingService],
  exports: [JudgingService],
})
export class JudgingModule {}
