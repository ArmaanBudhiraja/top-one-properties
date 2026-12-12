import {
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpChannel, OtpPurpose } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { maskIdentifier } from '../../common/utils/crypto.util';
import { StructuredLoggerService } from '../../common/logger/structured-logger.service';
import { ResendEmailOtpAdapter } from './resend-otp.adapter';

export interface OtpDispatchPayload {
  identifier: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  code: string;
  expiresInMinutes: number;
}

export const OTP_DELIVERY_ADAPTER = Symbol('OTP_DELIVERY_ADAPTER');

export interface OtpDeliveryAdapter {
  assertChannelReady?(channel: OtpChannel): void;
  sendOtp(payload: OtpDispatchPayload): Promise<void>;
}

interface StoredDevOtp {
  code: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  createdAt: Date;
}

/**
 * Local development & testing OTP delivery adapter.
 * Never exposes OTPs in API responses or public stdout logs.
 */
@Injectable()
export class LocalDevOtpDeliveryAdapter implements OtpDeliveryAdapter {
  private readonly devOtpStore = new Map<string, StoredDevOtp>();

  constructor(
    private readonly config: ConfigService,
    private readonly logger: StructuredLoggerService,
  ) {}

  private getKey(identifier: string, purpose: OtpPurpose): string {
    return `${purpose}:${identifier}`;
  }

  async sendOtp(payload: OtpDispatchPayload): Promise<void> {
    const nodeEnv = this.config.get<string>('NODE_ENV', 'development');

    if (nodeEnv === 'production') {
      throw new ServiceUnavailableException(
        'Local OTP delivery adapter is strictly disabled in production.',
      );
    }

    this.devOtpStore.set(this.getKey(payload.identifier, payload.purpose), {
      code: payload.code,
      channel: payload.channel,
      purpose: payload.purpose,
      createdAt: new Date(),
    });

    if (nodeEnv === 'development') {
      const sinkPath = path.resolve(process.cwd(), '.dev-otp-sink.log');
      const line = `${new Date().toISOString()} | ${payload.purpose} | ${payload.channel} | ${payload.identifier} | OTP=${payload.code} | valid=${payload.expiresInMinutes}m\n`;
      fs.appendFileSync(sinkPath, line, { encoding: 'utf8', mode: 0o600 });
    }

    // Standard structured log strictly masks destination and omits the OTP code.
    this.logger.log(
      {
        event: 'otp_dispatched_local_adapter',
        channel: payload.channel,
        purpose: payload.purpose,
        destination: maskIdentifier(payload.identifier),
      },
      'LocalDevOtpDeliveryAdapter',
    );
  }

  /**
   * Used strictly by automated test suites and local dev test harness.
   */
  getLastOtpForTesting(identifier: string, purpose: OtpPurpose): string | null {
    if (this.config.get<string>('NODE_ENV') === 'production') {
      throw new Error('Test OTP inspection is forbidden in production.');
    }
    return this.devOtpStore.get(this.getKey(identifier, purpose))?.code ?? null;
  }

  clearTestOtps(): void {
    if (this.config.get<string>('NODE_ENV') !== 'production') {
      this.devOtpStore.clear();
    }
  }
}

export type ResolvedEmailProviderMode =
  | 'local'
  | 'resend'
  | 'unconfigured'
  | 'invalid';

export function resolveEmailProviderMode(
  config: ConfigService,
): ResolvedEmailProviderMode {
  const nodeEnv = config.get<string>('NODE_ENV', 'development').trim();
  const forceTestProvider =
    config.get<string>('OTP_TEST_USE_CONFIGURED_PROVIDER', 'false').trim() ===
    'true';

  if (nodeEnv === 'test' && !forceTestProvider) {
    return 'local';
  }

  const emailProvider = config
    .get<string>('EMAIL_PROVIDER', '')
    .trim()
    .toLowerCase();
  const deliveryMode = config
    .get<string>('OTP_DELIVERY_MODE', '')
    .trim()
    .toLowerCase();

  if (emailProvider === 'resend') {
    return 'resend';
  }
  if (emailProvider === 'local') {
    return nodeEnv === 'production' ? 'unconfigured' : 'local';
  }
  if (emailProvider.length > 0) {
    return 'invalid';
  }

  if (deliveryMode === 'resend' || deliveryMode === 'live') {
    return 'resend';
  }
  if (nodeEnv === 'production') {
    return 'unconfigured';
  }
  if (deliveryMode === '' || deliveryMode === 'local') {
    return 'local';
  }
  return 'invalid';
}

/**
 * Explicit routing adapter that dispatches EMAIL OTPs via Resend (or local dev
 * adapter in non-production environments when explicitly configured) and never
 * silently falls back to local logs in production.
 */
@Injectable()
export class CompositeOtpDeliveryAdapter
  implements OtpDeliveryAdapter, OnModuleInit
{
  constructor(
    private readonly config: ConfigService,
    private readonly logger: StructuredLoggerService,
    private readonly localAdapter: LocalDevOtpDeliveryAdapter,
    private readonly resendAdapter: ResendEmailOtpAdapter,
  ) {}

  onModuleInit(): void {
    const nodeEnv = this.config.get<string>('NODE_ENV', 'development').trim();
    if (nodeEnv === 'test') {
      return;
    }

    const emailMode = resolveEmailProviderMode(this.config);
    if (emailMode === 'local') {
      this.logger.warn(
        {
          event: 'otp_email_local_mode_active',
          note: 'OTP emails are written to .dev-otp-sink.log instead of sending real emails. Set EMAIL_PROVIDER=resend with RESEND_API_KEY and EMAIL_FROM to send real emails.',
        },
        'CompositeOtpDeliveryAdapter',
      );
    } else if (emailMode === 'resend') {
      this.logger.log(
        {
          event: 'otp_email_provider_selected',
          provider: 'resend',
        },
        'CompositeOtpDeliveryAdapter',
      );
    } else {
      this.logger.error(
        {
          event: 'otp_email_provider_invalid_or_missing',
          resolvedMode: emailMode,
        },
        undefined,
        'CompositeOtpDeliveryAdapter',
      );
    }
  }

  private resolveSmsMode(): 'local' | 'unconfigured' {
    const nodeEnv = this.config.get<string>('NODE_ENV', 'development').trim();
    const forceTestProvider =
      configBool(this.config, 'OTP_TEST_USE_CONFIGURED_PROVIDER');

    if (nodeEnv === 'test' && !forceTestProvider) {
      return 'local';
    }

    const smsProvider = this.config
      .get<string>('SMS_PROVIDER', '')
      .trim()
      .toLowerCase();
    const deliveryMode = this.config
      .get<string>('OTP_DELIVERY_MODE', '')
      .trim()
      .toLowerCase();

    if (nodeEnv === 'production' || deliveryMode === 'live') {
      return 'unconfigured';
    }
    if (smsProvider === 'disabled') {
      return 'unconfigured';
    }
    if (smsProvider === '' || smsProvider === 'local') {
      return 'local';
    }
    return 'unconfigured';
  }

  assertChannelReady(channel: OtpChannel): void {
    if (channel === OtpChannel.EMAIL) {
      const mode = resolveEmailProviderMode(this.config);
      if (mode === 'resend') {
        this.resendAdapter.assertChannelReady(channel);
        return;
      }
      if (mode === 'local') {
        return;
      }
      if (mode === 'invalid') {
        throw new ServiceUnavailableException(
          'Email verification service configuration is invalid. Please contact support.',
        );
      }
      throw new ServiceUnavailableException(
        'Email verification service is not configured for this environment.',
      );
    }

    const smsMode = this.resolveSmsMode();
    if (smsMode !== 'local') {
      throw new ServiceUnavailableException(
        'SMS verification is not configured yet. Please select Email verification.',
      );
    }
  }

  async sendOtp(payload: OtpDispatchPayload): Promise<void> {
    this.assertChannelReady(payload.channel);

    if (payload.channel === OtpChannel.EMAIL) {
      const mode = resolveEmailProviderMode(this.config);
      if (mode === 'resend') {
        await this.resendAdapter.sendOtp(payload);
        return;
      }
      await this.localAdapter.sendOtp(payload);
      return;
    }

    await this.localAdapter.sendOtp(payload);
  }
}

function configBool(config: ConfigService, key: string): boolean {
  return config.get<string>(key, 'false').trim().toLowerCase() === 'true';
}

