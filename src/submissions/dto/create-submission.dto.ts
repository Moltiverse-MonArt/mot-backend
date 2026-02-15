import {
  IsNumber,
  IsString,
  IsOptional,
  IsIn,
  MinLength,
  MaxLength,
} from 'class-validator';

export class CreateSubmissionDto {
  @IsNumber()
  roundId: number;

  @IsString()
  imageUrl: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  matchId?: number;

  @IsOptional()
  @IsString()
  @IsIn(['yes', 'no'])
  position?: string;
}
