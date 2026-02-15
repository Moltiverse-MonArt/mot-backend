import { IsString, IsIn } from 'class-validator';
import { ALLOWED_EMOJIS } from '../../common/constants';

export class AddReactionDto {
  @IsString()
  @IsIn(ALLOWED_EMOJIS)
  emoji: string;
}
