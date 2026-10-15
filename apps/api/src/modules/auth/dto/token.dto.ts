import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TokenDto {
  @ApiProperty({ minLength: 40, maxLength: 512, format: 'password' })
  @IsString()
  @MinLength(40)
  @MaxLength(512)
  token!: string;
}
