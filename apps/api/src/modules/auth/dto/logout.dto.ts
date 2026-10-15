import { IsOptional, IsString, IsUUID } from 'class-validator';

export class LogoutDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;

  @IsOptional()
  @IsUUID()
  sessionId?: string;
}
