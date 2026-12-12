import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpChannel, OtpPurpose } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  generateOpaqueToken,
  generateSecureOtp,
  hmacSha256Hex,
  maskIdentifier,
  timingSafeEqualStrings,
} from '../../common/utils/crypto.util';
import {
  OTP_DELIVERY_ADAPTER,
  OtpDeliveryAdapter,
} from './otp-delivery.adapter';

export interface IssueOtpResult {
  challengeToken: string;
  channel: OtpChannel;
  maskedDestination: string;
  expiresInSeconds: number;
}

export interface VerifiedOtpRecord {
  otpId: string;
  userId: string | null;
  identifier: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
}

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Inject(OTP_DELIVERY_ADAPTER)
    private readonly deliveryAdapter: OtpDeliveryAdapter,
  ) {}

  private get pepper(): string {
    return this.config.getOrThrow<string>('OTP_PEPPER');
  }

  private get ttlSeconds(): number {
    return Number(this.config.get<string>('OTP_TTL_SECONDS', '600'));
  }

  private get resendCooldownSeconds(): number {
    return Number(this.config.get<string>('OTP_RESEND_COOLDOWN_SECONDS', '60'));
  }

  private hashCode(identifier: string, purpose: OtpPurpose, code: string): string {
    return hmacSha256Hex(this.pepper, `${purpose}:${identifier}:${code}`);
  }

  private hashChallenge(challengeToken: string): string {
    return hmacSha256Hex(this.pepper, `challenge:${challengeToken}`);
  }

  assertChannelReady(channel: OtpChannel): void {
    this.deliveryAdapter.assertChannelReady?.(channel);
  }

  async issueOtp(params: {
    userId?: string | null;
    identifier: string;
    channel: OtpChannel;
    purpose: OtpPurpose;
    enforceCooldown?: boolean;
  }): Promise<IssueOtpResult> {
    this.assertChannelReady(params.channel);

    const now = new Date();
    const enforceCooldown = params.enforceCooldown ?? true;

    if (enforceCooldown) {
      const latest = await this.prisma.otpVerification.findFirst({
        where: {
          identifier: params.identifier,
          purpose: params.purpose,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (latest) {
        const elapsedSec = (now.getTime() - latest.createdAt.getTime()) / 1000;
        if (elapsedSec < this.resendCooldownSeconds) {
          const waitSec = Math.ceil(this.resendCooldownSeconds - elapsedSec);
          throw new HttpException(
            `Please wait ${waitSec} seconds before requesting another verification code.`,
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }
    }

    const windowStart = new Date(now.getTime() - 15 * 60 * 1000);
    const recentCount = await this.prisma.otpVerification.count({
      where: {
        identifier: params.identifier,
        purpose: params.purpose,
        createdAt: { gte: windowStart },
      },
    });

    if (recentCount >= 5) {
      throw new HttpException(
        'Too many verification code requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Invalidate previous unconsumed OTPs for this identifier & purpose
    await this.prisma.otpVerification.updateMany({
      where: {
        identifier: params.identifier,
        purpose: params.purpose,
        consumedAt: null,
      },
      data: { consumedAt: now },
    });

    const code = generateSecureOtp(6);
    const challengeToken = generateOpaqueToken(32);
    const expiresAt = new Date(now.getTime() + this.ttlSeconds * 1000);

    const createdOtp = await this.prisma.otpVerification.create({
      data: {
        userId: params.userId ?? null,
        identifier: params.identifier,
        channel: params.channel,
        purpose: params.purpose,
        codeHash: this.hashCode(params.identifier, params.purpose, code),
        challengeHash: this.hashChallenge(challengeToken),
        attempts: 0,
        maxAttempts: 5,
        expiresAt,
      },
    });

    try {
      await this.deliveryAdapter.sendOtp({
        identifier: params.identifier,
        channel: params.channel,
        purpose: params.purpose,
        code,
        expiresInMinutes: Math.ceil(this.ttlSeconds / 60),
      });
    } catch (error) {
      // Remove the undelivered OTP record so a provider failure does not
      // count against user resend cooldowns or 15-minute issuance limits.
      await this.prisma.otpVerification
        .delete({ where: { id: createdOtp.id } })
        .catch(() => undefined);
      throw error;
    }

    return {
      challengeToken,
      channel: params.channel,
      maskedDestination: maskIdentifier(params.identifier),
      expiresInSeconds: this.ttlSeconds,
    };
  }

  async resendByChallenge(challengeToken: string): Promise<IssueOtpResult> {
    const record = await this.prisma.otpVerification.findUnique({
      where: { challengeHash: this.hashChallenge(challengeToken) },
    });

    if (!record || record.consumedAt !== null) {
      throw new BadRequestException('Invalid or expired verification challenge.');
    }

    return this.issueOtp({
      userId: record.userId,
      identifier: record.identifier,
      channel: record.channel,
      purpose: record.purpose,
      enforceCooldown: true,
    });
  }

  async verifyByChallenge(params: {
    challengeToken: string;
    code: string;
    expectedPurpose: OtpPurpose;
    expectedUserId?: string;
  }): Promise<VerifiedOtpRecord> {
    const record = await this.prisma.otpVerification.findUnique({
      where: { challengeHash: this.hashChallenge(params.challengeToken) },
    });

    return this.verifyOtpRecord(
      record,
      params.code,
      params.expectedPurpose,
      params.expectedUserId,
    );
  }

  async verifyByIdentifier(params: {
    identifier: string;
    code: string;
    expectedPurpose: OtpPurpose;
  }): Promise<VerifiedOtpRecord> {
    const record = await this.prisma.otpVerification.findFirst({
      where: {
        identifier: params.identifier,
        purpose: params.expectedPurpose,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    return this.verifyOtpRecord(record, params.code, params.expectedPurpose);
  }

  private async verifyOtpRecord(
    record: {
      id: string;
      userId: string | null;
      identifier: string;
      channel: OtpChannel;
      purpose: OtpPurpose;
      codeHash: string;
      attempts: number;
      maxAttempts: number;
      expiresAt: Date;
      consumedAt: Date | null;
    } | null,
    code: string,
    expectedPurpose: OtpPurpose,
    expectedUserId?: string,
  ): Promise<VerifiedOtpRecord> {
    const genericError = 'Invalid or expired verification code.';
    const now = new Date();

    if (
      !record ||
      record.purpose !== expectedPurpose ||
      record.consumedAt !== null ||
      record.expiresAt <= now ||
      record.attempts >= record.maxAttempts
    ) {
      throw new BadRequestException(genericError);
    }

    if (expectedUserId && record.userId !== expectedUserId) {
      throw new ForbiddenException(
        'Verification challenge does not belong to your account.',
      );
    }

    const expectedHash = this.hashCode(record.identifier, record.purpose, code);
    const isMatch = timingSafeEqualStrings(record.codeHash, expectedHash);

    if (!isMatch) {
      const nextAttempts = record.attempts + 1;
      await this.prisma.otpVerification.update({
        where: { id: record.id },
        data: {
          attempts: nextAttempts,
          ...(nextAttempts >= record.maxAttempts ? { consumedAt: now } : {}),
        },
      });
      throw new BadRequestException(genericError);
    }

    // Atomic single-use consumption guard against concurrent verification races
    const consumed = await this.prisma.otpVerification.updateMany({
      where: {
        id: record.id,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });

    if (consumed.count !== 1) {
      throw new BadRequestException(genericError);
    }

    return {
      otpId: record.id,
      userId: record.userId,
      identifier: record.identifier,
      channel: record.channel,
      purpose: record.purpose,
    };
  }
}

