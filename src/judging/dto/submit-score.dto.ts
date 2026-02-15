import { IsNumber, IsObject, IsOptional, IsString } from 'class-validator';

export class SubmitScoreDto {
  @IsNumber()
  roundId: number;

  @IsNumber()
  submissionId: number;

  @IsObject()
  scores: Record<string, number>;

  @IsOptional()
  @IsString()
  commentary?: string;
}
