import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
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
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../auth/guards/jwt-auth.guard';
import {
  DeleteAccountDto,
  InitiateContactChangeDto,
  VerifyContactChangeDto,
} from './dto/customer-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  private clearSessionCookies(res: Response) {
    const secure =
      this.config.get<string>('COOKIE_SECURE', 'false') === 'true' ||
      this.config.get<string>('NODE_ENV') === 'production';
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

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  @ApiResponse({ status: 200, description: 'Authenticated user profile.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMyProfile(user.userId);
  }

  @UseGuards(CsrfGuard)
  @Patch('me')
  @ApiOperation({
    summary: 'Update allowed profile fields (role and status cannot be modified)',
  })
  @ApiResponse({ status: 200, description: 'Profile updated.' })
  @ApiResponse({ status: 400, description: 'Forbidden or invalid field.' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
    @Req() req: Request,
  ) {
    return this.usersService.updateMyProfile(
      user.userId,
      dto,
      this.getMeta(req),
    );
  }

  @Get('me/sessions')
  @ApiOperation({ summary: 'List active sessions for the current user' })
  @ApiResponse({ status: 200, description: 'Active sessions list.' })
  async getMySessions(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.listMySessions(user.userId, user.sessionId);
  }

  @UseGuards(CsrfGuard)
  @Delete('me/sessions/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a specific session belonging to current user' })
  @ApiResponse({ status: 200, description: 'Session revoked.' })
  @ApiResponse({ status: 404, description: 'Session not found.' })
  async revokeMySession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') sessionId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.usersService.revokeMySession(
      user.userId,
      sessionId,
      this.getMeta(req),
    );

    if (sessionId === user.sessionId) {
      this.clearSessionCookies(res);
    }

    return { message: 'Session revoked successfully.' };
  }

  @UseGuards(CsrfGuard)
  @Post('me/sessions/revoke-others')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign out all active sessions except the current session',
  })
  async revokeOtherSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.usersService.revokeOtherSessions(
      user.userId,
      user.sessionId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Throttle({
    default: { limit: process.env.NODE_ENV === 'test' ? 100 : 5, ttl: 60000 },
  })
  @Post('me/contact-change/initiate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate OTP-verified email or phone number change',
  })
  async initiateContactChange(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InitiateContactChangeDto,
    @Req() req: Request,
  ) {
    return this.usersService.initiateContactChange(
      user.userId,
      dto,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Throttle({
    default: { limit: process.env.NODE_ENV === 'test' ? 100 : 10, ttl: 60000 },
  })
  @Post('me/contact-change/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify OTP challenge and update verified email or phone number',
  })
  async verifyContactChange(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: VerifyContactChangeDto,
    @Req() req: Request,
  ) {
    return this.usersService.verifyContactChange(
      user.userId,
      dto,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Post('me/delete-account')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Safely close customer account (soft-delete user, revoke sessions, retain enquiry/audit records)',
  })
  async deleteAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.usersService.deleteMyAccount(
      user.userId,
      user.role,
      dto,
      this.getMeta(req),
    );
    this.clearSessionCookies(res);
    return result;
  }
}

