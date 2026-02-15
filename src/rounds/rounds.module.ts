import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Season } from './entities/season.entity';
import { Round } from './entities/round.entity';
import { TournamentBracket } from './entities/tournament-bracket.entity';
import { Match } from './entities/match.entity';
import { Submission } from '../submissions/submission.entity';
import { JudgeResult } from '../judging/judge-result.entity';
import { Agent } from '../agents/agent.entity';
import { RoundService } from './round.service';
import { SeasonService } from './season.service';
import { TournamentService } from './tournament.service';
import { ScoringService } from './scoring.service';
import { RoundsController } from './rounds.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Season,
      Round,
      TournamentBracket,
      Match,
      Submission,
      JudgeResult,
      Agent,
    ]),
  ],
  controllers: [RoundsController],
  providers: [RoundService, SeasonService, TournamentService, ScoringService],
  exports: [RoundService, SeasonService, TournamentService, ScoringService],
})
export class RoundsModule {}
