import { IsString, IsIn, IsOptional, IsNumber } from 'class-validator';
import { VALID_STATES } from '../../common/constants';

export class TransitionStateDto {
  @IsString()
  @IsIn([...VALID_STATES])
  newState: string;

  @IsOptional()
  @IsString()
  topic?: string;

  @IsOptional()
  @IsNumber()
  winnerId?: number;
}
