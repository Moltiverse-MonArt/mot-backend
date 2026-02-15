import { IsNumber, IsString } from 'class-validator';

export class PlaceTournamentBetDto {
  @IsNumber()
  seasonId: number;

  @IsNumber()
  roundId: number;

  @IsString()
  bettorWallet: string;

  @IsNumber()
  predictedFirst: number;

  @IsNumber()
  predictedSecond: number;

  @IsString()
  amount: string;

  @IsString()
  txHash: string;
}
