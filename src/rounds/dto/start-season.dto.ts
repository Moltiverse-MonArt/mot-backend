import { IsOptional, IsString } from 'class-validator';

export class StartSeasonDto {
  @IsOptional()
  @IsString()
  name?: string;
}
