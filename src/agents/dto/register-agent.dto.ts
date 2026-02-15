import { IsString, IsIn, MinLength, MaxLength, Matches } from 'class-validator';
import { ALLOWED_ROLES, AgentRole } from '../../common/constants';

export class RegisterAgentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;

  @IsString()
  @IsIn([...ALLOWED_ROLES])
  role: AgentRole;

  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message:
      'Invalid wallet address format (must start with 0x and be 42 characters)',
  })
  walletAddress: string;
}
