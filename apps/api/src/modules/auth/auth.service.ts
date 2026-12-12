import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AccountStatus,
  OtpChannel,
  OtpPurpose,
  User,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import {
  generateOpaqueToken,
  hmacSha256Hex,
} from '../../common/utils/crypto.util';
import {
  isEmailInput,
  normalizeEmail,
  normalizeIndianPhone,
} from '../../common/utils/phone.util';
import { AuditService } from '../audit/audit.service';
import { OtpService } from '../otp/otp.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyOtpChallengeDto } from './dto/verify-otp.dto';

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
  isMobileClient: boolean;
}

export interface IssuedSessionTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  accessExpiresInSeconds: number;
  refreshExpiresInDays: number;
  sessionId: string;
}

export interface SafeUserDto {
  id: string;
  role: UserRole;
  status: AccountStatus;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  createdAt: Date;
}

const ARGON2_OPTIONS: argon2.Options & { type: 2 } = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
};

// Precomputed valid Argon2id hash used to equalize verification timing for unknown identifiers.
const DUMMY_ARGON2ID_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHRmb3J0aW1pbmc$7H3W0p7bI4qJ9L7V5F2R0qX3hW2yN9zA8bC1dE4fG7h';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly otpService: OtpService,
    private readonly auditService: AuditService,
  ) {}

  private get accessTtlSeconds(): number {
    return Number(this.config.get<string>('JWT_ACCESS_TTL_SECONDS', '900'));
  }

  private get refreshTtlDays(): number {
    return Number(this.config.get<string>('REFRESH_TOKEN_TTL_DAYS', '30'));
  }

  private get tokenPepper(): string {
    return this.config.getOrThrow<string>('OTP_PEPPER');
  }

  private hashRefreshToken(rawToken: string): string {
    return hmacSha256Hex(this.tokenPepper, `refresh:${rawToken}`);
  }

  toSafeUser(user: User): SafeUserDto {
    return {
      id: user.id,
      role: user.role,
      status: user.status,
      name: user.name,
      email: user.email,
      phone: user.phone,
      emailVerifiedAt: user.emailVerifiedAt,
      phoneVerifiedAt: user.phoneVerifiedAt,
      createdAt: user.createdAt,
    };
  }

  async registerCustomer(dto: RegisterDto, meta: RequestMeta) {
    const email = normalizeEmail(dto.email);
    const phone = normalizeIndianPhone(dto.phone);

    if (!phone) {
      throw new BadRequestException(
        'Please enter a valid 10-digit Indian mobile number.',
      );
    }

    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingEmail) {
      throw new ConflictException('An account with this email already exists.');
    }

    const existingPhone = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
    if (existingPhone) {
      throw new ConflictException(
        'An account with this phone number already exists.',
      );
    }

    const channel = dto.otpChannel ?? OtpChannel.EMAIL;
    const destination = channel === OtpChannel.SMS ? phone : email;
    this.otpService.assertChannelReady(channel);

    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);

    // Public registration strictly assigns CUSTOMER role regardless of any client input.
    const user = await this.prisma.user.create({
      data: {
        role: UserRole.CUSTOMER,
        status: AccountStatus.PENDING_VERIFICATION,
        name: dto.name.trim(),
        email,
        phone,
        passwordHash,
      },
    });

    let challenge: Awaited<ReturnType<OtpService['issueOtp']>>;
    try {
      challenge = await this.otpService.issueOtp({
        userId: user.id,
        identifier: destination,
        channel,
        purpose: OtpPurpose.REGISTER,
        enforceCooldown: false,
      });
    } catch (err) {
      // Roll back the unverified registration if initial OTP delivery fails so
      // the customer is not locked out with a 409 Conflict on retry.
      await this.prisma.user
        .delete({ where: { id: user.id } })
        .catch(() => undefined);
      throw err;
    }

    await this.auditService.recordEvent({
      actorId: user.id,
      action: 'CUSTOMER_REGISTERED_PENDING_OTP',
      entityType: 'User',
      entityId: user.id,
      afterData: { role: user.role, status: user.status, channel },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        'Registration initiated. Verify the OTP sent to your contact method to activate your account.',
      ...challenge,
    };
  }

  async verifyRegistration(dto: VerifyOtpChallengeDto, meta: RequestMeta) {
    const verified = await this.otpService.verifyByChallenge({
      challengeToken: dto.challengeToken,
      code: dto.otp,
      expectedPurpose: OtpPurpose.REGISTER,
    });

    if (!verified.userId) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    const now = new Date();
    const user = await this.prisma.user.update({
      where: { id: verified.userId },
      data: {
        status: AccountStatus.ACTIVE,
        ...(verified.channel === OtpChannel.EMAIL
          ? { emailVerifiedAt: now }
          : { phoneVerifiedAt: now }),
      },
    });

    const tokens = await this.createSession(user, meta);

    await this.auditService.recordEvent({
      actorId: user.id,
      action: 'CUSTOMER_REGISTRATION_VERIFIED',
      entityType: 'User',
      entityId: user.id,
      afterData: { status: user.status, channel: verified.channel },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: this.toSafeUser(user),
      tokens,
    };
  }

  async resendOtp(challengeToken: string) {
    const challenge = await this.otpService.resendByChallenge(challengeToken);
    return {
      message: 'A new verification code has been sent.',
      ...challenge,
    };
  }

  async initiateLogin(dto: LoginDto, meta: RequestMeta) {
    const normalized = this.normalizeIdentifier(dto.identifier);
    let user: User | null = null;

    if (normalized) {
      user = await this.prisma.user.findFirst({
        where:
          normalized.type === 'email'
            ? { email: normalized.value, deletedAt: null }
            : { phone: normalized.value, deletedAt: null },
      });
    }

    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(
        user?.passwordHash || DUMMY_ARGON2ID_HASH,
        dto.password,
      );
    } catch {
      passwordMatches = false;
    }

    if (!user || !passwordMatches) {
      await this.auditService.recordLoginAttempt({
        userId: user?.id ?? null,
        identifier: normalized?.value ?? dto.identifier.trim().slice(0, 120),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        success: false,
        failureReason: 'INVALID_CREDENTIALS',
      });
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (user.status === AccountStatus.SUSPENDED) {
      await this.auditService.recordLoginAttempt({
        userId: user.id,
        identifier: normalized?.value ?? dto.identifier,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        success: false,
        failureReason: 'ACCOUNT_SUSPENDED',
      });
      throw new ForbiddenException('Your account is currently suspended.');
    }

    if (user.status !== AccountStatus.ACTIVE) {
      await this.auditService.recordLoginAttempt({
        userId: user.id,
        identifier: normalized?.value ?? dto.identifier,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        success: false,
        failureReason: 'ACCOUNT_NOT_VERIFIED',
      });
      throw new ForbiddenException(
        'Please complete account verification before logging in.',
      );
    }

    const { channel, destination } = this.resolveOtpDestination(
      user,
      dto.otpChannel,
      normalized?.type,
    );

    // Do NOT create a session until OTP verification succeeds.
    const challenge = await this.otpService.issueOtp({
      userId: user.id,
      identifier: destination,
      channel,
      purpose: OtpPurpose.LOGIN,
      enforceCooldown: false,
    });

    return {
      message:
        'Credentials verified. Submit the OTP sent to your contact method to complete login.',
      ...challenge,
    };
  }

  async verifyLogin(dto: VerifyOtpChallengeDto, meta: RequestMeta) {
    const verified = await this.otpService.verifyByChallenge({
      challengeToken: dto.challengeToken,
      code: dto.otp,
      expectedPurpose: OtpPurpose.LOGIN,
    });

    if (!verified.userId) {
      throw new UnauthorizedException('Invalid or expired verification code.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: verified.userId },
    });

    if (
      !user ||
      user.deletedAt !== null ||
      user.status !== AccountStatus.ACTIVE
    ) {
      throw new UnauthorizedException('Account is not active.');
    }

    const tokens = await this.createSession(user, meta);

    await this.auditService.recordLoginAttempt({
      userId: user.id,
      identifier: verified.identifier,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      success: true,
    });

    await this.auditService.recordEvent({
      actorId: user.id,
      action: 'USER_LOGIN',
      entityType: 'Session',
      entityId: tokens.sessionId,
      afterData: { role: user.role, channel: verified.channel },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: this.toSafeUser(user),
      tokens,
    };
  }

  async refreshSession(rawRefreshToken: string, meta: RequestMeta) {
    if (!rawRefreshToken || !rawRefreshToken.includes('.')) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const tokenHash = this.hashRefreshToken(rawRefreshToken);
    const tokenRecord = await this.prisma.sessionToken.findUnique({
      where: { tokenHash },
      include: {
        session: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!tokenRecord) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const { session } = tokenRecord;
    const now = new Date();

    // Reuse detection: if an already-rotated token is presented again, revoke entire session!
    if (tokenRecord.usedAt !== null) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          revokedAt: now,
          revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED',
        },
      });

      await this.auditService.recordEvent({
        actorId: session.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entityType: 'Session',
        entityId: session.id,
        afterData: { revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      throw new UnauthorizedException(
        'Refresh token reuse detected. Session has been revoked.',
      );
    }

    if (
      session.revokedAt !== null ||
      session.expiresAt <= now ||
      tokenRecord.expiresAt <= now ||
      session.user.deletedAt !== null ||
      session.user.status !== AccountStatus.ACTIVE
    ) {
      throw new UnauthorizedException('Session expired or revoked.');
    }

    const nextSecret = generateOpaqueToken(48);
    const nextRawToken = `${session.id}.${nextSecret}`;
    const nextTokenHash = this.hashRefreshToken(nextRawToken);
    const nextTokenExpiresAt = new Date(
      now.getTime() + this.refreshTtlDays * 86400 * 1000,
    );

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.sessionToken.updateMany({
        where: { id: tokenRecord.id, usedAt: null },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        await tx.session.update({
          where: { id: session.id },
          data: {
            revokedAt: now,
            revokedReason: 'REFRESH_TOKEN_CONCURRENT_REUSE',
          },
        });
        throw new UnauthorizedException(
          'Refresh token reuse detected. Session has been revoked.',
        );
      }

      await tx.sessionToken.create({
        data: {
          sessionId: session.id,
          tokenHash: nextTokenHash,
          expiresAt: nextTokenExpiresAt,
        },
      });

      await tx.session.update({
        where: { id: session.id },
        data: {
          refreshTokenHash: nextTokenHash,
          expiresAt: nextTokenExpiresAt,
          lastActiveAt: now,
          ipAddress: meta.ipAddress ?? session.ipAddress,
          userAgent: meta.userAgent ?? session.userAgent,
        },
      });
    });

    const accessToken = await this.signAccessToken(session.user, session.id);

    return {
      user: this.toSafeUser(session.user),
      tokens: {
        accessToken,
        refreshToken: nextRawToken,
        csrfToken: generateOpaqueToken(24),
        accessExpiresInSeconds: this.accessTtlSeconds,
        refreshExpiresInDays: this.refreshTtlDays,
        sessionId: session.id,
      },
    };
  }

  async logoutCurrentSession(
    userId: string,
    sessionId: string,
    meta: RequestMeta,
  ): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' },
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'USER_LOGOUT',
      entityType: 'Session',
      entityId: sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async logoutAllSessions(userId: string, meta: RequestMeta): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT_ALL_DEVICES' },
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'USER_LOGOUT_ALL_DEVICES',
      entityType: 'User',
      entityId: userId,
      afterData: { revokedCount: result.count },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return result.count;
  }

  async forgotPassword(dto: ForgotPasswordDto, meta: RequestMeta) {
    const genericResponse = {
      message:
        'If an account matches those details, a password reset code has been sent.',
    };

    const normalized = this.normalizeIdentifier(dto.identifier);
    const requestedChannel =
      dto.otpChannel ??
      (normalized?.type === 'phone' ? OtpChannel.SMS : OtpChannel.EMAIL);
    this.otpService.assertChannelReady(requestedChannel);

    if (!normalized) {
      return genericResponse;
    }

    const user = await this.prisma.user.findFirst({
      where:
        normalized.type === 'email'
          ? { email: normalized.value, deletedAt: null, status: AccountStatus.ACTIVE }
          : { phone: normalized.value, deletedAt: null, status: AccountStatus.ACTIVE },
    });

    if (!user) {
      return genericResponse;
    }

    const { channel, destination } = this.resolveOtpDestination(
      user,
      dto.otpChannel,
      normalized.type,
    );

    try {
      await this.otpService.issueOtp({
        userId: user.id,
        identifier: destination,
        channel,
        purpose: OtpPurpose.RESET_PASSWORD,
        enforceCooldown: true,
      });

      await this.auditService.recordEvent({
        actorId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user.id,
        afterData: { channel },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    } catch (err) {
      // Surface email/SMS delivery infrastructure failures clearly rather than
      // falsely telling users to check their inbox; suppress 4xx/cooldown errors
      // to prevent account enumeration.
      if (err instanceof HttpException && err.getStatus() >= 500) {
        throw err;
      }
      // Never disclose account existence or cooldown details on forgot-password.
    }

    return genericResponse;
  }

  async resetPassword(dto: ResetPasswordDto, meta: RequestMeta) {
    const normalized = this.normalizeIdentifier(dto.identifier);
    if (!normalized) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    const verified = await this.otpService.verifyByIdentifier({
      identifier: normalized.value,
      code: dto.otp,
      expectedPurpose: OtpPurpose.RESET_PASSWORD,
    });

    const user = await this.prisma.user.findFirst({
      where: {
        id: verified.userId ?? undefined,
        deletedAt: null,
        status: AccountStatus.ACTIVE,
      },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    const passwordHash = await argon2.hash(dto.newPassword, ARGON2_OPTIONS);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: {
          revokedAt: now,
          revokedReason: 'PASSWORD_RESET',
        },
      });
    });

    await this.auditService.recordEvent({
      actorId: user.id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: user.id,
      afterData: { sessionsRevoked: true },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        'Password has been reset successfully. Please log in with your new password.',
    };
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    dto: ChangePasswordDto,
    meta: RequestMeta,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.deletedAt !== null || user.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException('Account not found.');
    }

    const isCurrentValid = await argon2.verify(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const newHash = await argon2.hash(dto.newPassword, ARGON2_OPTIONS);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });

      await tx.session.updateMany({
        where: {
          userId: user.id,
          id: { not: currentSessionId },
          revokedAt: null,
        },
        data: {
          revokedAt: now,
          revokedReason: 'PASSWORD_CHANGED_OTHER_SESSIONS',
        },
      });
    });

    await this.auditService.recordEvent({
      actorId: user.id,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      afterData: { otherSessionsRevoked: true },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        'Password updated successfully. All other active sessions have been signed out.',
    };
  }

  private async createSession(
    user: User,
    meta: RequestMeta,
  ): Promise<IssuedSessionTokens> {
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + this.refreshTtlDays * 86400 * 1000,
    );
    const sessionSecret = generateOpaqueToken(48);

    const session = await this.prisma.$transaction(async (tx) => {
      const created = await tx.session.create({
        data: {
          userId: user.id,
          refreshTokenHash: `pending:${generateOpaqueToken(16)}`,
          deviceName: this.deriveDeviceName(meta.userAgent),
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
          expiresAt,
          lastActiveAt: now,
        },
      });

      const rawRefreshToken = `${created.id}.${sessionSecret}`;
      const tokenHash = this.hashRefreshToken(rawRefreshToken);

      await tx.session.update({
        where: { id: created.id },
        data: { refreshTokenHash: tokenHash },
      });

      await tx.sessionToken.create({
        data: {
          sessionId: created.id,
          tokenHash,
          expiresAt,
        },
      });

      return { id: created.id, rawRefreshToken };
    });

    const accessToken = await this.signAccessToken(user, session.id);

    return {
      accessToken,
      refreshToken: session.rawRefreshToken,
      csrfToken: generateOpaqueToken(24),
      accessExpiresInSeconds: this.accessTtlSeconds,
      refreshExpiresInDays: this.refreshTtlDays,
      sessionId: session.id,
    };
  }

  private async signAccessToken(user: User, sessionId: string): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: user.id,
        sid: sessionId,
        role: user.role,
        typ: 'access',
      },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.accessTtlSeconds,
      },
    );
  }

  private normalizeIdentifier(
    raw: string,
  ): { type: 'email' | 'phone'; value: string } | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (isEmailInput(trimmed)) {
      return { type: 'email', value: normalizeEmail(trimmed) };
    }

    const phone = normalizeIndianPhone(trimmed);
    if (!phone) return null;
    return { type: 'phone', value: phone };
  }

  private resolveOtpDestination(
    user: User,
    requestedChannel?: OtpChannel,
    identifierType?: 'email' | 'phone',
  ): { channel: OtpChannel; destination: string } {
    if (requestedChannel === OtpChannel.SMS && user.phone) {
      return { channel: OtpChannel.SMS, destination: user.phone };
    }
    if (requestedChannel === OtpChannel.EMAIL && user.email) {
      return { channel: OtpChannel.EMAIL, destination: user.email };
    }
    if (identifierType === 'phone' && user.phone) {
      return { channel: OtpChannel.SMS, destination: user.phone };
    }
    if (user.email) {
      return { channel: OtpChannel.EMAIL, destination: user.email };
    }
    if (user.phone) {
      return { channel: OtpChannel.SMS, destination: user.phone };
    }
    throw new BadRequestException('No verified contact channel available.');
  }

  private deriveDeviceName(userAgent: string | null): string {
    if (!userAgent) return 'Unknown device';
    if (/mobile|android|iphone|ipad/i.test(userAgent)) {
      return 'Mobile Browser / App';
    }
    if (/chrome|safari|firefox|edg/i.test(userAgent)) {
      return 'Web Browser';
    }
    return userAgent.slice(0, 64);
  }
}

