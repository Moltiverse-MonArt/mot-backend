import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TournamentBet } from './tournament-bet.entity';
import { Season } from '../rounds/entities/season.entity';
import { Round } from '../rounds/entities/round.entity';
import { BettingService } from './betting.service';
import { BettingController } from './betting.controller';

@Module({
  imports: [TypeOrmModule.forFeature([TournamentBet, Season, Round])],
  controllers: [BettingController],
  providers: [BettingService],
  exports: [BettingService],
})
export class BettingModule {}
