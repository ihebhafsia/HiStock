import { ApiProperty } from '@nestjs/swagger';

export class AuthUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  emailVerified!: boolean;

  @ApiProperty({ enum: ['ACTIVE', 'SUSPENDED', 'DISABLED'] })
  status!: string;
}

export class TokenPairResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ format: 'password' })
  refreshToken!: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType!: 'Bearer';

  @ApiProperty({ example: 600 })
  expiresIn!: number;

  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;
}

export class VerificationRequiredResponseDto {
  @ApiProperty({ enum: [true] })
  verificationRequired!: true;

  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;
}

export class AuthMessageResponseDto {
  @ApiProperty()
  message!: string;
}

export class AuthSuccessResponseDto {
  @ApiProperty({ enum: [true] })
  success!: true;
}

export class AuthErrorEnvelopeDto {
  @ApiProperty({
    example: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
  })
  error!: { code: string; message: string };

  @ApiProperty({
    example: {
      requestId: 'uuid',
      timestamp: '2026-10-13T12:00:00.000Z',
      path: '/api/v1/auth/login',
    },
  })
  meta!: { requestId: string; timestamp: string; path: string };
}

export class AuthSessionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ nullable: true })
  deviceLabel!: string | null;

  @ApiProperty({ nullable: true })
  platform!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ format: 'date-time' })
  lastUsedAt!: Date;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: Date;

  @ApiProperty()
  current!: boolean;
}

export class WebSessionResponseDto {
  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;

  @ApiProperty({ example: 600 })
  expiresIn!: number;
}
