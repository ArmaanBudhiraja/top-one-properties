import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpChannel } from '@prisma/client';
import { Resend } from 'resend';
import { StructuredLoggerService } from '../../common/logger/structured-logger.service';
import { maskIdentifier } from '../../common/utils/crypto.util';
import { buildOtpEmailContent } from './email-templates';
import type {
  OtpDeliveryAdapter,
  OtpDispatchPayload,
} from './otp-delivery.adapter';

interface ResendConfig {
  apiKey: string;
  emailFrom: string;
  appUrl?: string;
}

function isPlaceholderValue(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized.includes('your_resend_api_key') ||
    normalized.includes('re_your_') ||
    normalized.includes('your_email') ||
    normalized === 'changeme'
  );
}

/**
 * Production-ready transactional email OTP adapter backed by the official Resend SDK.
 */
@Injectable()
export class ResendEmailOtpAdapter implements OtpDeliveryAdapter {
  private cachedClientKey: string | null = null;
  private cachedClient: Resend | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly logger: StructuredLoggerService,
  ) {}

  private readConfig(): ResendConfig {
    const apiKey = this.config.get<string>('RESEND_API_KEY', '').trim();
    const emailFrom = this.config.get<string>('EMAIL_FROM', '').trim();
    const appUrl = this.config.get<string>('APP_URL', '').trim() || undefined;

    if (!apiKey || isPlaceholderValue(apiKey)) {
      this.logger.error(
        {
          event: 'otp_email_provider_misconfigured',
          provider: 'resend',
          reason: 'RESEND_API_KEY is missing or still set to a placeholder',
        },
        undefined,
        'ResendEmailOtpAdapter',
      );
      throw new ServiceUnavailableException(
        'Email verification service is not configured yet. Please try again later or contact support.',
      );
    }

    if (
      !emailFrom ||
      isPlaceholderValue(emailFrom) ||
      !emailFrom.includes('@')
    ) {
      this.logger.error(
        {
          event: 'otp_email_provider_misconfigured',
          provider: 'resend',
          reason: 'EMAIL_FROM is missing or invalid',
        },
        undefined,
        'ResendEmailOtpAdapter',
      );
      throw new ServiceUnavailableException(
        'Email verification sender is not configured yet. Please try again later or contact support.',
      );
    }

    return { apiKey, emailFrom, appUrl };
  }

  protected getClient(apiKey: string): Resend {
    if (this.cachedClient && this.cachedClientKey === apiKey) {
      return this.cachedClient;
    }
    this.cachedClientKey = apiKey;
    this.cachedClient = new Resend(apiKey);
    return this.cachedClient;
  }

  assertChannelReady(channel: OtpChannel): void {
    if (channel !== OtpChannel.EMAIL) {
      throw new ServiceUnavailableException(
        'SMS OTP delivery is not configured for this provider.',
      );
    }
    this.readConfig();
  }

  async sendOtp(payload: OtpDispatchPayload): Promise<void> {
    if (payload.channel !== OtpChannel.EMAIL) {
      throw new ServiceUnavailableException(
        'Resend adapter can only deliver email OTPs.',
      );
    }

    const { apiKey, emailFrom, appUrl } = this.readConfig();
    const client = this.getClient(apiKey);
    const content = buildOtpEmailContent({
      purpose: payload.purpose,
      code: payload.code,
      expiresInMinutes: payload.expiresInMinutes,
      appUrl,
    });

    const maskedDestination = maskIdentifier(payload.identifier);

    let response: Awaited<ReturnType<Resend['emails']['send']>>;
    try {
      response = await client.emails.send({
        from: emailFrom,
        to: [payload.identifier],
        subject: content.subject,
        html: content.html,
        text: content.text,
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Unexpected Resend transport error';
      this.logger.error(
        {
          event: 'otp_email_delivery_exception',
          provider: 'resend',
          purpose: payload.purpose,
          destination: maskedDestination,
          errorMessage,
        },
        err instanceof Error ? err.stack : undefined,
        'ResendEmailOtpAdapter',
      );
      throw new BadGatewayException(
        'Unable to send verification email right now. Please try again in a moment.',
      );
    }

    if (response.error) {
      const statusCode =
        'statusCode' in response.error &&
        typeof response.error.statusCode === 'number'
          ? response.error.statusCode
          : undefined;
      const errorName = response.error.name;
      const errorMessage = response.error.message;

      this.logger.error(
        {
          event: 'otp_email_delivery_rejected',
          provider: 'resend',
          purpose: payload.purpose,
          destination: maskedDestination,
          statusCode,
          errorName,
          errorMessage,
        },
        undefined,
        'ResendEmailOtpAdapter',
      );

      if (
        statusCode === 401 ||
        statusCode === 403 ||
        errorName === 'invalid_api_key' ||
        errorName === 'restricted_api_key'
      ) {
        throw new ServiceUnavailableException(
          'Email verification service authentication failed. Please try again later or contact support.',
        );
      }

      if (statusCode === 422 || errorName === 'validation_error') {
        throw new ServiceUnavailableException(
          'Email verification sender or recipient could not be accepted by the email service. Please verify your email address or contact support.',
        );
      }

      throw new BadGatewayException(
        'Unable to deliver the verification email right now. Please try again shortly.',
      );
    }

    this.logger.log(
      {
        event: 'otp_email_dispatched',
        provider: 'resend',
        purpose: payload.purpose,
        destination: maskedDestination,
        messageId: response.data?.id ?? null,
      },
      'ResendEmailOtpAdapter',
    );
  }
}
