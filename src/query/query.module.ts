import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Agent } from '../agents/agent.entity';
import { Season } from '../rounds/entities/season.entity';
import { Round } from '../rounds/entities/round.entity';
import { Submission } from '../submissions/submission.entity';
import { Match } from '../rounds/entities/match.entity';
import { JudgeResult } from '../judging/judge-result.entity';
import { QueryController } from './query.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Agent,
      Season,
      Round,
      Submission,
      Match,
      JudgeResult,
    ]),
  ],
  controllers: [QueryController],
})
export class QueryModule {}
