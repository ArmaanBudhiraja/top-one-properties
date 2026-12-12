import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AccountStatus,
  OtpChannel,
  OtpPurpose,
  SiteVisitStatus,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';
import {
  normalizeEmail,
  normalizeIndianPhone,
} from '../../common/utils/phone.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OtpService } from '../otp/otp.service';
import {
  ContactChangeType,
  DeleteAccountDto,
  InitiateContactChangeDto,
  VerifyContactChangeDto,
} from './dto/customer-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

const EMAIL_FORMAT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly otpService: OtpService,
  ) {}

  async getMyProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        name: true,
        email: true,
        phone: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        themePreference: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateProfileDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.themePreference !== undefined
          ? { themePreference: dto.themePreference }
          : {}),
      },
      select: {
        id: true,
        role: true,
        status: true,
        name: true,
        email: true,
        phone: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        themePreference: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: userId,
      afterData: { ...dto },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async listMySessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastActiveAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        userAgent: true,
        ipAddress: true,
        lastActiveAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeMySession(
    userId: string,
    targetSessionId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<void> {
    // Enforce strict ownership check (IDOR protection)
    const session = await this.prisma.session.findFirst({
      where: {
        id: targetSessionId,
        userId,
        revokedAt: null,
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        revokedAt: new Date(),
        revokedReason: 'USER_REVOKED_SESSION',
      },
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'SESSION_REVOKED',
      entityType: 'Session',
      entityId: session.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async revokeOtherSessions(
    userId: string,
    currentSessionId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const now = new Date();
    const res = await this.prisma.session.updateMany({
      where: {
        userId,
        id: { not: currentSessionId },
        revokedAt: null,
      },
      data: {
        revokedAt: now,
        revokedReason: 'USER_REVOKED_OTHER_SESSIONS',
      },
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'OTHER_SESSIONS_REVOKED',
      entityType: 'Session',
      entityId: currentSessionId,
      afterData: { revokedCount: res.count },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        res.count > 0
          ? `Signed out ${res.count} other active session${res.count === 1 ? '' : 's'}.`
          : 'No other active sessions were found.',
      revokedSessions: res.count,
    };
  }

  async initiateContactChange(
    userId: string,
    dto: InitiateContactChangeDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt !== null || user.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException('Account is not active.');
    }

    const passwordValid = await argon2.verify(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!passwordValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    let normalized: string;
    let channel: OtpChannel;

    if (dto.type === ContactChangeType.EMAIL) {
      normalized = normalizeEmail(dto.value);
      if (!EMAIL_FORMAT_RE.test(normalized)) {
        throw new BadRequestException('Please enter a valid email address.');
      }
      if (user.email === normalized) {
        throw new BadRequestException(
          'This email address is already linked to your account.',
        );
      }
      const existing = await this.prisma.user.findUnique({
        where: { email: normalized },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException(
          'An account with this email address already exists.',
        );
      }
      channel = OtpChannel.EMAIL;
    } else {
      const phone = normalizeIndianPhone(dto.value);
      if (!phone) {
        throw new BadRequestException(
          'Please enter a valid 10-digit Indian mobile number.',
        );
      }
      normalized = phone;
      if (user.phone === normalized) {
        throw new BadRequestException(
          'This phone number is already linked to your account.',
        );
      }
      const existing = await this.prisma.user.findUnique({
        where: { phone: normalized },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException(
          'An account with this phone number already exists.',
        );
      }
      channel = OtpChannel.SMS;
    }

    const challenge = await this.otpService.issueOtp({
      userId,
      identifier: normalized,
      channel,
      purpose: OtpPurpose.VERIFY_CONTACT,
      enforceCooldown: true,
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'CONTACT_CHANGE_INITIATED',
      entityType: 'User',
      entityId: userId,
      afterData: { type: dto.type, channel },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message: `A 6-digit verification code has been sent to ${challenge.maskedDestination}.`,
      ...challenge,
    };
  }

  async verifyContactChange(
    userId: string,
    dto: VerifyContactChangeDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const verified = await this.otpService.verifyByChallenge({
      challengeToken: dto.challengeToken,
      code: dto.otp,
      expectedPurpose: OtpPurpose.VERIFY_CONTACT,
      expectedUserId: userId,
    });

    if (!verified.userId || verified.userId !== userId) {
      throw new ForbiddenException('Verification challenge does not belong to your account.');
    }

    const now = new Date();
    const isEmail = verified.channel === OtpChannel.EMAIL;

    await this.prisma.$transaction(async (tx) => {
      const conflict = await tx.user.findFirst({
        where: {
          id: { not: userId },
          ...(isEmail
            ? { email: verified.identifier }
            : { phone: verified.identifier }),
        },
        select: { id: true },
      });
      if (conflict) {
        throw new ConflictException(
          isEmail
            ? 'This email address is already registered to another account.'
            : 'This phone number is already registered to another account.',
        );
      }

      await tx.user.update({
        where: { id: userId },
        data: isEmail
          ? { email: verified.identifier, emailVerifiedAt: now }
          : { phone: verified.identifier, phoneVerifiedAt: now },
      });
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'CONTACT_CHANGE_VERIFIED',
      entityType: 'User',
      entityId: userId,
      afterData: { channel: verified.channel },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getMyProfile(userId);
  }

  async deleteMyAccount(
    userId: string,
    role: UserRole,
    dto: DeleteAccountDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    if (role === UserRole.OWNER_ADMIN) {
      throw new ForbiddenException(
        'The primary business owner account cannot be deleted through self-service.',
      );
    }

    if (dto.confirmationText.trim().toUpperCase() !== 'DELETE') {
      throw new BadRequestException(
        'Please type DELETE exactly to confirm account deletion.',
      );
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt !== null || user.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException('Account is not active.');
    }

    const passwordValid = await argon2.verify(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!passwordValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const now = new Date();
    const sanitizedReason = dto.reason?.trim() || null;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          status: AccountStatus.DELETED,
          deletedAt: now,
          deletionReason: sanitizedReason,
        },
      });

      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: {
          revokedAt: now,
          revokedReason: 'USER_ACCOUNT_DELETED',
        },
      });

      await tx.siteVisitRequest.updateMany({
        where: {
          customerId: userId,
          status: {
            in: [
              SiteVisitStatus.REQUESTED,
              SiteVisitStatus.CONFIRMED,
              SiteVisitStatus.RESCHEDULE_REQUESTED,
            ],
          },
        },
        data: {
          status: SiteVisitStatus.CANCELLED,
          ownerResponse: 'Cancelled automatically following customer account closure.',
        },
      });
    });

    await this.auditService.recordEvent({
      actorId: userId,
      action: 'ACCOUNT_DELETED_BY_USER',
      entityType: 'User',
      entityId: userId,
      afterData: {
        retainedBusinessRecords: true,
        hasReason: Boolean(sanitizedReason),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        'Your account has been closed and all active sessions have been revoked. Historical enquiry and audit records are retained as required.',
    };
  }
}

