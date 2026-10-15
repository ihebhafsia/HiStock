import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RefreshDto {
  @ApiProperty({ minLength: 40, maxLength: 100, format: 'password' })
  @IsString()
  @MinLength(40)
  @MaxLength(100)
  refreshToken!: string;
}
