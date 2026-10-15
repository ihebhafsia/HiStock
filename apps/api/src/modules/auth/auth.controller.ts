import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { randomBytes } from 'node:crypto';
import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { AuthException } from './auth-exception';
import type { AuthPrincipal, AuthenticatedRequest } from './auth.types';
import { Public } from './public.decorator';
import { constantTimeEquals } from './auth.utils';
import { NoStoreInterceptor } from './no-store.interceptor';
import { EmailDto } from './dto/email.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { TokenDto } from './dto/token.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import {
  AuthErrorEnvelopeDto,
  AuthMessageResponseDto,
  AuthSessionResponseDto,
  AuthSuccessResponseDto,
  AuthUserResponseDto,
  TokenPairResponseDto,
  VerificationRequiredResponseDto,
  WebSessionResponseDto,
} from './dto/auth-responses.dto';

class SessionIdParam {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}

@ApiTags('authentication')
@ApiExtraModels(
  AuthErrorEnvelopeDto,
  AuthMessageResponseDto,
  AuthSessionResponseDto,
  AuthSuccessResponseDto,
  AuthUserResponseDto,
  TokenPairResponseDto,
  VerificationRequiredResponseDto,
  WebSessionResponseDto,
)
@UseInterceptors(NoStoreInterceptor)
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Register an account and queue email verification' })
  @ApiAcceptedResponse({ type: AuthMessageResponseDto })
  @ApiBadRequestResponse({ type: AuthErrorEnvelopeDto })
  register(@Body() dto: RegisterDto, @Ip() ip: string) {
    return this.auth.register(dto, ip);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate and create a device session' })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(TokenPairResponseDto) },
        { $ref: getSchemaPath(VerificationRequiredResponseDto) },
      ],
    },
  })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  login(@Body() dto: LoginDto, @Ip() ip: string) {
    return this.auth.login(dto, ip);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate a refresh token' })
  @ApiOkResponse({ type: TokenPairResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  refresh(@Body() dto: RefreshDto, @Ip() ip: string) {
    return this.auth.refresh(dto.refreshToken, ip);
  }

  @Public()
  @Post('web/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start a browser session using HttpOnly cookies' })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(WebSessionResponseDto) },
        { $ref: getSchemaPath(VerificationRequiredResponseDto) },
      ],
    },
  })
  async webLogin(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertOrigin(request);
    const result = await this.auth.login(dto, ip);
    if ('verificationRequired' in result) return result;
    this.setWebSessionCookies(response, result.accessToken, result.refreshToken);
    return { user: result.user, expiresIn: result.expiresIn };
  }

  @Public()
  @Post('web/refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate the browser refresh cookie with CSRF protection' })
  @ApiOkResponse({ type: WebSessionResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  async webRefresh(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertWebCsrf(request);
    const refreshToken = this.readCookie(request, 'histock_refresh');
    if (!refreshToken)
      throw new AuthException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'Refresh token is invalid or expired.',
      );
    const result = await this.auth.refresh(refreshToken, request.ip ?? 'unknown');
    this.setWebSessionCookies(response, result.accessToken, result.refreshToken);
    return { user: result.user, expiresIn: result.expiresIn };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current session immediately' })
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  logout(@CurrentUser() principal: AuthPrincipal, @Ip() ip: string) {
    return this.auth.logout(principal, ip);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke every active session for the user' })
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  logoutAll(@CurrentUser() principal: AuthPrincipal, @Ip() ip: string) {
    return this.auth.logoutAll(principal, ip);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated profile' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  me(@CurrentUser() principal: AuthPrincipal) {
    return this.auth.me(principal);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  @ApiBadRequestResponse({ type: AuthErrorEnvelopeDto })
  verifyEmail(@Body() dto: TokenDto, @Ip() ip: string) {
    return this.auth.verifyEmail(dto.token, ip);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthMessageResponseDto })
  resendVerification(@Body() dto: EmailDto, @Ip() ip: string) {
    return this.auth.resendVerification(dto.email, ip);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthMessageResponseDto })
  forgotPassword(@Body() dto: EmailDto, @Ip() ip: string) {
    return this.auth.forgotPassword(dto.email, ip);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  @ApiBadRequestResponse({ type: AuthErrorEnvelopeDto })
  resetPassword(@Body() dto: ResetPasswordDto, @Ip() ip: string) {
    return this.auth.resetPassword(dto.token, dto.password, ip);
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOkResponse({ type: AuthSessionResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  sessions(@CurrentUser() principal: AuthPrincipal) {
    return this.auth.sessions(principal);
  }

  @Delete('sessions/:id')
  @ApiBearerAuth()
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  revokeSession(
    @CurrentUser() principal: AuthPrincipal,
    @Param() params: SessionIdParam,
    @Ip() ip: string,
  ) {
    return this.auth.revokeSession(principal, params.id, ip);
  }

  @Post('web/logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the browser session and clear its cookies' })
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  async webLogout(
    @CurrentUser() principal: AuthPrincipal,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.logout(principal, ip);
    this.clearWebSessionCookies(response);
    return result;
  }

  private setWebSessionCookies(
    response: Response,
    accessToken: string,
    refreshToken: string,
  ): void {
    const secure = this.config.get<string>('NODE_ENV') === 'production';
    const sessionCookie = {
      httpOnly: true,
      secure,
      sameSite: 'strict' as const,
      path: '/',
    };
    response.cookie('histock_access', accessToken, {
      ...sessionCookie,
      maxAge: this.config.get<number>('AUTH_ACCESS_TOKEN_TTL_SECONDS', 600) * 1000,
    });
    response.cookie('histock_refresh', refreshToken, {
      ...sessionCookie,
      maxAge: this.config.get<number>('AUTH_REFRESH_TOKEN_TTL_DAYS', 30) * 86_400_000,
    });
    response.cookie('histock_csrf', randomBytes(32).toString('base64url'), {
      httpOnly: false,
      secure,
      sameSite: 'strict',
      path: '/',
      maxAge: this.config.get<number>('AUTH_REFRESH_TOKEN_TTL_DAYS', 30) * 86_400_000,
    });
  }

  private clearWebSessionCookies(response: Response): void {
    const secure = this.config.get<string>('NODE_ENV') === 'production';
    response.clearCookie('histock_access', {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      path: '/',
    });
    response.clearCookie('histock_refresh', {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      path: '/',
    });
    response.clearCookie('histock_csrf', { secure, sameSite: 'strict', path: '/' });
  }

  private assertWebCsrf(request: AuthenticatedRequest): void {
    this.assertOrigin(request);
    const cookie = this.readCookie(request, 'histock_csrf');
    const header = request.header('x-csrf-token');
    if (!cookie || !header || !constantTimeEquals(cookie, header)) {
      throw new AuthException(
        HttpStatus.FORBIDDEN,
        'CSRF_VALIDATION_FAILED',
        'Request could not be verified.',
      );
    }
  }

  private assertOrigin(request: AuthenticatedRequest): void {
    const origin = request.header('origin');
    const allowedOrigins = this.config
      .get<string>('CORS_ORIGINS', 'http://localhost:3000')
      .split(',')
      .map((item) => item.trim());
    if (!origin || !allowedOrigins.includes(origin)) {
      throw new AuthException(
        HttpStatus.FORBIDDEN,
        'ORIGIN_VALIDATION_FAILED',
        'Request could not be verified.',
      );
    }
  }

  private readCookie(request: AuthenticatedRequest, name: string): string | undefined {
    const cookieHeader = request.headers.cookie;
    if (!cookieHeader) return undefined;
    for (const part of cookieHeader.split(';')) {
      const separator = part.indexOf('=');
      if (separator >= 0 && part.slice(0, separator).trim() === name) {
        try {
          return decodeURIComponent(part.slice(separator + 1).trim());
        } catch {
          return undefined;
        }
      }
    }
    return undefined;
  }
}

@ApiTags('users')
@ApiBearerAuth()
@ApiExtraModels(AuthErrorEnvelopeDto, AuthUserResponseDto)
@UseInterceptors(NoStoreInterceptor)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Patch('me')
  @ApiOperation({ summary: 'Update the authenticated profile' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiUnauthorizedResponse({ type: AuthErrorEnvelopeDto })
  updateMe(@CurrentUser() principal: AuthPrincipal, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(principal, dto);
  }
}
