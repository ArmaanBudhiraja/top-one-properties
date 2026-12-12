import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { generateOpaqueToken } from '../../common/utils/crypto.util';
import { AuthService, IssuedSessionTokens, RequestMeta } from './auth.service';
import {
  AuthenticatedUser,
  CurrentUser,
} from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyOtpChallengeDto } from './dto/verify-otp.dto';
import { CsrfGuard } from './guards/csrf.guard';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from './guards/jwt-auth.guard';

const authThrottleLimit = (limit: number) =>
  process.env.NODE_ENV === 'test' ? 500 : limit;

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get isCookieSecure(): boolean {
    return (
      this.config.get<string>('COOKIE_SECURE', 'false') === 'true' ||
      this.config.get<string>('NODE_ENV') === 'production'
    );
  }

  private getRequestMeta(req: Request): RequestMeta {
    const forwarded = req.headers['x-forwarded-for'];
    const ipAddress =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]) ||
      req.ip ||
      null;
    const userAgent = req.headers['user-agent'] || null;
    const clientType = req.headers['x-client-type'];
    return {
      ipAddress,
      userAgent,
      isMobileClient: clientType === 'mobile',
    };
  }

  private setSessionCookies(res: Response, tokens: IssuedSessionTokens): void {
    const secure = this.isCookieSecure;

    res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/api/v1',
      maxAge: tokens.accessExpiresInSeconds * 1000,
    });

    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: tokens.refreshExpiresInDays * 86400 * 1000,
    });

    res.cookie(CSRF_COOKIE_NAME, tokens.csrfToken, {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: tokens.refreshExpiresInDays * 86400 * 1000,
    });
  }

  private clearSessionCookies(res: Response): void {
    const secure = this.isCookieSecure;
    res.clearCookie(ACCESS_COOKIE_NAME, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/api/v1',
    });
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/api/v1/auth',
    });
    res.clearCookie(CSRF_COOKIE_NAME, {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      path: '/',
    });
  }

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'Issue CSRF double-submit cookie token for web clients' })
  @ApiResponse({ status: 200, description: 'CSRF token issued.' })
  getCsrfToken(@Res({ passthrough: true }) res: Response) {
    const csrfToken = generateOpaqueToken(24);
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      secure: this.isCookieSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60 * 1000,
    });
    return { csrfToken };
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(5), ttl: 60000 } })
  @Post('register')
  @ApiOperation({
    summary: 'Register a new CUSTOMER account and send verification OTP',
  })
  @ApiResponse({ status: 201, description: 'Registration pending OTP verification.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 409, description: 'Email or phone already registered.' })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.registerCustomer(dto, this.getRequestMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(10), ttl: 60000 } })
  @Post('verify-registration')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify customer registration OTP and start authenticated session',
  })
  @ApiResponse({ status: 200, description: 'Account verified and session started.' })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP.' })
  async verifyRegistration(
    @Body() dto: VerifyOtpChallengeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = this.getRequestMeta(req);
    const result = await this.authService.verifyRegistration(dto, meta);
    this.setSessionCookies(res, result.tokens);

    return {
      user: result.user,
      sessionId: result.tokens.sessionId,
      ...(meta.isMobileClient
        ? {
            accessToken: result.tokens.accessToken,
            refreshToken: result.tokens.refreshToken,
            expiresIn: result.tokens.accessExpiresInSeconds,
          }
        : {}),
    };
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(5), ttl: 60000 } })
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend OTP for an active challenge with cooldown' })
  @ApiResponse({ status: 200, description: 'OTP re-sent.' })
  @ApiResponse({ status: 429, description: 'Resend cooldown active.' })
  async resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto.challengeToken);
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(8), ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Step 1 of login: validate credentials and send OTP (no session created yet)',
  })
  @ApiResponse({ status: 200, description: 'Credentials verified, OTP sent.' })
  @ApiResponse({ status: 401, description: 'Invalid credentials.' })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.initiateLogin(dto, this.getRequestMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(10), ttl: 60000 } })
  @Post('verify-login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Step 2 of login: verify OTP and create persistent session',
  })
  @ApiResponse({ status: 200, description: 'Login complete and session active.' })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP.' })
  async verifyLogin(
    @Body() dto: VerifyOtpChallengeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = this.getRequestMeta(req);
    const result = await this.authService.verifyLogin(dto, meta);
    this.setSessionCookies(res, result.tokens);

    return {
      user: result.user,
      sessionId: result.tokens.sessionId,
      ...(meta.isMobileClient
        ? {
            accessToken: result.tokens.accessToken,
            refreshToken: result.tokens.refreshToken,
            expiresIn: result.tokens.accessExpiresInSeconds,
          }
        : {}),
    };
  }

  @Public()
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: authThrottleLimit(20), ttl: 60000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Rotate refresh token and renew access session (detects token reuse)',
  })
  @ApiResponse({ status: 200, description: 'Session rotated successfully.' })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or reused token.' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = this.getRequestMeta(req);
    const cookieRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;
    const rawToken = cookieRefresh || dto.refreshToken;

    if (!rawToken) {
      throw new UnauthorizedException('Refresh token is required.');
    }

    try {
      const result = await this.authService.refreshSession(rawToken, meta);
      this.setSessionCookies(res, result.tokens);

      return {
        user: result.user,
        sessionId: result.tokens.sessionId,
        ...(meta.isMobileClient
          ? {
              accessToken: result.tokens.accessToken,
              refreshToken: result.tokens.refreshToken,
              expiresIn: result.tokens.accessExpiresInSeconds,
            }
          : {}),
      };
    } catch (error) {
      this.clearSessionCookies(res);
      throw error;
    }
  }

  @UseGuards(CsrfGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('topone_access')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout current session and clear auth cookies' })
  @ApiResponse({ status: 200, description: 'Logged out.' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logoutCurrentSession(
      user.userId,
      user.sessionId,
      this.getRequestMeta(req),
    );
    this.clearSessionCookies(res);
    return { message: 'Logged out successfully.' };
  }

  @UseGuards(CsrfGuard)
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('topone_access')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke all active sessions across all devices' })
  @ApiResponse({ status: 200, description: 'All sessions revoked.' })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const revokedCount = await this.authService.logoutAllSessions(
      user.userId,
      this.getRequestMeta(req),
    );
    this.clearSessionCookies(res);
    return {
      message: 'Logged out from all devices.',
      revokedSessions: revokedCount,
    };
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(5), ttl: 60000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate password reset OTP without disclosing account existence',
  })
  @ApiResponse({ status: 200, description: 'Generic confirmation returned.' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.forgotPassword(dto, this.getRequestMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: authThrottleLimit(8), ttl: 60000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset password via OTP and revoke all active sessions',
  })
  @ApiResponse({ status: 200, description: 'Password reset and sessions revoked.' })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP.' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto, this.getRequestMeta(req));
  }

  @UseGuards(CsrfGuard)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('topone_access')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Change authenticated user password and revoke all other sessions',
  })
  @ApiResponse({ status: 200, description: 'Password changed.' })
  @ApiResponse({ status: 401, description: 'Incorrect current password.' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ) {
    return this.authService.changePassword(
      user.userId,
      user.sessionId,
      dto,
      this.getRequestMeta(req),
    );
  }
}
