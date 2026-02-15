import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { BettingService } from './betting.service';
import { PlaceTournamentBetDto } from './dto/place-bet.dto';
import { Public } from '../common/decorators/public.decorator';

@Controller()
export class BettingController {
  constructor(private readonly bettingService: BettingService) {}

  @Public()
  @Post('tournament-bet')
  @HttpCode(HttpStatus.CREATED)
  async placeTournamentBet(@Body() dto: PlaceTournamentBetDto) {
    const bet = await this.bettingService.placeTournamentBet(dto);
    return { success: true, bet };
  }

  @Public()
  @Get('tournament-odds/:seasonId')
  async getTournamentOdds(@Param('seasonId') seasonId: string) {
    const id = parseInt(seasonId);
    if (isNaN(id)) {
      throw new BadRequestException('Invalid season ID');
    }

    return this.bettingService.getTournamentOdds(id);
  }
}
