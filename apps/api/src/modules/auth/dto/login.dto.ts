import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @ApiProperty({ minLength: 1, maxLength: 128, format: 'password' })
  @ApiPropertyOptional({ maxLength: 120, default: 'Unknown device' })
  @ApiPropertyOptional({ maxLength: 40, default: 'unknown' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  @IsString()
  @MaxLength(120)
  deviceLabel = 'Unknown device';

  @IsString()
  @MaxLength(40)
  platform = 'unknown';
}
