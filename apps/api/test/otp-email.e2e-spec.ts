import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { OtpChannel, OtpPurpose } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { StructuredLoggerService } from '../src/common/logger/structured-logger.service';
import {
  CompositeOtpDeliveryAdapter,
  LocalDevOtpDeliveryAdapter,
  resolveEmailProviderMode,
} from '../src/modules/otp/otp-delivery.adapter';
import { ResendEmailOtpAdapter } from '../src/modules/otp/resend-otp.adapter';
import { PrismaService } from '../src/prisma/prisma.service';

interface SentEmailRecord {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
}

function extractSixDigitOtp(text: string): string {
  const match = text.match(/Your verification code:\s*(\d{6})/);
  if (!match) {
    throw new Error(`Unable to extract 6-digit OTP from email text: ${text}`);
  }
  return match[1];
}

describe('OTP Email Delivery via Resend (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let resendAdapter: ResendEmailOtpAdapter;
  let sentEmails: SentEmailRecord[] = [];
  let mockSendBehavior:
    | 'success'
    | 'invalid_credentials'
    | 'provider_502'
    | 'network_throw' = 'success';

  const savedEnv: Record<string, string | undefined> = {};
  const envOverrides: Record<string, string> = {
    OTP_TEST_USE_CONFIGURED_PROVIDER: 'true',
    EMAIL_PROVIDER: 'resend',
    RESEND_API_KEY: 're_test_mock_secret_key_for_e2e_only',
    EMAIL_FROM: 'Top One Properties <noreply@toponeproperties.in>',
    APP_URL: 'https://toponeproperties.in',
  };

  const runId = Date.now().toString().slice(-6);
  const testUser = {
    name: 'Kabir Malhotra',
    email: `e2e.otpemail.${runId}@example.com`,
    phone: `95${runId}41`.slice(0, 10),
    password: 'StrongOtpEmail@2026!',
  };
  const rollbackUser = {
    name: 'Simran Kaur',
    email: `e2e.otprollback.${runId}@example.com`,
    phone: `94${runId}42`.slice(0, 10),
    password: 'StrongRollback@2026!',
  };
  const createdEmails = [testUser.email, rollbackUser.email];

  beforeAll(async () => {
    for (const [key, value] of Object.entries(envOverrides)) {
      savedEnv[key] = process.env[key];
      process.env[key] = value;
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    resendAdapter = app.get(ResendEmailOtpAdapter);

    jest
      .spyOn(
        resendAdapter as unknown as {
          getClient: (apiKey: string) => unknown;
        },
        'getClient',
      )
      .mockImplementation(() => ({
        emails: {
          send: async (payload: SentEmailRecord) => {
            if (mockSendBehavior === 'network_throw') {
              throw new Error('Resend upstream socket timeout');
            }
            if (mockSendBehavior === 'invalid_credentials') {
              return {
                data: null,
                error: {
                  name: 'invalid_api_key',
                  message: 'API key is invalid',
                  statusCode: 401,
                },
              };
            }
            if (mockSendBehavior === 'provider_502') {
              return {
                data: null,
                error: {
                  name: 'application_error',
                  message: 'Upstream mail gateway error',
                  statusCode: 502,
                },
              };
            }
            sentEmails.push(payload);
            return {
              data: { id: `email_${sentEmails.length}` },
              error: null,
            };
          },
        },
      }));
  });

  afterEach(() => {
    mockSendBehavior = 'success';
    jest.restoreAllMocks();
    // Re-attach client spy so subsequent tests keep using the mock transport
    jest
      .spyOn(
        resendAdapter as unknown as {
          getClient: (apiKey: string) => unknown;
        },
        'getClient',
      )
      .mockImplementation(() => ({
        emails: {
          send: async (payload: SentEmailRecord) => {
            if (mockSendBehavior === 'network_throw') {
              throw new Error('Resend upstream socket timeout');
            }
            if (mockSendBehavior === 'invalid_credentials') {
              return {
                data: null,
                error: {
                  name: 'invalid_api_key',
                  message: 'API key is invalid',
                  statusCode: 401,
                },
              };
            }
            if (mockSendBehavior === 'provider_502') {
              return {
                data: null,
                error: {
                  name: 'application_error',
                  message: 'Upstream mail gateway error',
                  statusCode: 502,
                },
              };
            }
            sentEmails.push(payload);
            return {
              data: { id: `email_${sentEmails.length}` },
              error: null,
            };
          },
        },
      }));
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.otpVerification.deleteMany({
        where: { identifier: { in: createdEmails } },
      });
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    if (app) {
      await app.close();
    }
    for (const [key, prev] of Object.entries(savedEnv)) {
      if (prev === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev;
      }
    }
  });

  it('1 & 8 & 9. Dispatches branded registration OTP email, verifies OTP, and leaks zero secrets in logs/responses', async () => {
    const logLines: string[] = [];
    const logSpy = jest
      .spyOn(console, 'log')
      .mockImplementation((...args: unknown[]) => {
        logLines.push(args.map(String).join(' '));
      });

    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: testUser.name,
        email: testUser.email,
        phone: testUser.phone,
        password: testUser.password,
        confirmPassword: testUser.password,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(201);

    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.channel).toBe(OtpChannel.EMAIL);
    expect(regRes.body.data.maskedDestination).toContain('@example.com');
    expect(sentEmails).toHaveLength(1);

    const dispatched = sentEmails[0];
    expect(dispatched.from).toBe(envOverrides.EMAIL_FROM);
    expect(dispatched.to).toEqual([testUser.email]);
    expect(dispatched.subject).toContain('Top One Properties');
    expect(dispatched.html).toContain('Top One Properties');
    expect(dispatched.html).toContain('Manav Chowk, Ambala City');
    expect(dispatched.html).toContain('https://toponeproperties.in');
    expect(dispatched.html).toContain('10 minutes');

    const otpCode = extractSixDigitOtp(dispatched.text);
    // OTP and API key must never appear in HTTP response or stdout logs
    const serializedRes = JSON.stringify(regRes.body);
    expect(serializedRes).not.toContain(otpCode);
    expect(serializedRes).not.toContain(envOverrides.RESEND_API_KEY);
    const serializedLogs = logLines.join('\n');
    expect(serializedLogs).not.toContain(otpCode);
    expect(serializedLogs).not.toContain(envOverrides.RESEND_API_KEY);
    logSpy.mockRestore();

    // Wrong OTP attempt is rejected safely
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .send({
        challengeToken: regRes.body.data.challengeToken,
        otp: otpCode === '000000' ? '111111' : '000000',
      })
      .expect(400);

    // Correct OTP activates account and marks OTP consumed
    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .send({
        challengeToken: regRes.body.data.challengeToken,
        otp: otpCode,
      })
      .expect(200);

    expect(verifyRes.body.data.user.email).toBe(testUser.email);
  });

  it('2 & 7. Dispatches login OTP email, enforces resend cooldown, and sends fresh OTP after cooldown', async () => {
    const prevCount = sentEmails.length;
    const step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: testUser.email,
        password: testUser.password,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(200);

    expect(sentEmails.length).toBe(prevCount + 1);
    const firstOtp = extractSixDigitOtp(sentEmails[sentEmails.length - 1].text);
    expect(JSON.stringify(step1.body)).not.toContain(firstOtp);

    // Immediate resend triggers 429 cooldown without emailing again
    await request(app.getHttpServer())
      .post('/api/v1/auth/resend-otp')
      .send({ challengeToken: step1.body.data.challengeToken })
      .expect(429);
    expect(sentEmails.length).toBe(prevCount + 1);

    // Backdate latest OTP past cooldown and resend cleanly
    await prisma.otpVerification.updateMany({
      where: { identifier: testUser.email, purpose: OtpPurpose.LOGIN },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });

    const resendRes = await request(app.getHttpServer())
      .post('/api/v1/auth/resend-otp')
      .send({ challengeToken: step1.body.data.challengeToken })
      .expect(200);

    expect(sentEmails.length).toBe(prevCount + 2);
    const secondOtp = extractSixDigitOtp(sentEmails[sentEmails.length - 1].text);

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: resendRes.body.data.challengeToken,
        otp: secondOtp,
      })
      .expect(200);
  });

  it('3 & 6. Dispatches password-reset OTP email, rejects expired OTP, and verifies fresh OTP reset', async () => {
    const prevCount = sentEmails.length;
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({
        identifier: testUser.email,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(200);

    expect(sentEmails.length).toBe(prevCount + 1);
    const expiredOtp = extractSixDigitOtp(
      sentEmails[sentEmails.length - 1].text,
    );
    expect(sentEmails[sentEmails.length - 1].subject).toContain('Reset');

    // Expire OTP and confirm rejection
    await prisma.otpVerification.updateMany({
      where: {
        identifier: testUser.email,
        purpose: OtpPurpose.RESET_PASSWORD,
      },
      data: {
        expiresAt: new Date(Date.now() - 10_000),
        createdAt: new Date(Date.now() - 120_000),
      },
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        identifier: testUser.email,
        otp: expiredOtp,
        newPassword: 'AnotherStrongPassword@2026!',
        confirmPassword: 'AnotherStrongPassword@2026!',
      })
      .expect(400);

    // Issue fresh reset OTP and verify full password change
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({
        identifier: testUser.email,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(200);

    const freshOtp = extractSixDigitOtp(sentEmails[sentEmails.length - 1].text);
    const updatedPassword = 'UpdatedStrongPassword@2026!';
    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        identifier: testUser.email,
        otp: freshOtp,
        newPassword: updatedPassword,
        confirmPassword: updatedPassword,
      })
      .expect(200);

    testUser.password = updatedPassword;
  });

  it('4 & 5. Rolls back registration and OTP records on invalid Resend credentials or provider outage', async () => {
    const errorLines: string[] = [];
    const errSpy = jest
      .spyOn(console, 'error')
      .mockImplementation((...args: unknown[]) => {
        errorLines.push(args.map(String).join(' '));
      });

    // Invalid API key response from Resend returns 503 and rolls back user + OTP
    mockSendBehavior = 'invalid_credentials';
    const invalidKeyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: rollbackUser.name,
        email: rollbackUser.email,
        phone: rollbackUser.phone,
        password: rollbackUser.password,
        confirmPassword: rollbackUser.password,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(503);

    expect(invalidKeyRes.body.success).toBe(false);
    expect(JSON.stringify(invalidKeyRes.body)).not.toContain(
      envOverrides.RESEND_API_KEY,
    );
    expect(errorLines.join('\n')).not.toContain(envOverrides.RESEND_API_KEY);

    const ghostUser = await prisma.user.findUnique({
      where: { email: rollbackUser.email },
    });
    expect(ghostUser).toBeNull();

    // Missing RESEND_API_KEY returns 503 safely before creating user
    process.env.RESEND_API_KEY = '';
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: rollbackUser.name,
        email: rollbackUser.email,
        phone: rollbackUser.phone,
        password: rollbackUser.password,
        confirmPassword: rollbackUser.password,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(503);
    process.env.RESEND_API_KEY = envOverrides.RESEND_API_KEY;

    // Provider 502 / network failure during login rolls back undelivered OTP so retry works cleanly
    mockSendBehavior = 'provider_502';
    const otpBefore = await prisma.otpVerification.count({
      where: { identifier: testUser.email, purpose: OtpPurpose.LOGIN },
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: testUser.email,
        password: testUser.password,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(502);

    // Backdate any recent RESET_PASSWORD OTP so the resend cooldown allows testing upstream 502
    await prisma.otpVerification.updateMany({
      where: {
        identifier: testUser.email,
        purpose: OtpPurpose.RESET_PASSWORD,
      },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });

    // Forgot-password also surfaces 502 rather than falsely claiming email was sent
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({
        identifier: testUser.email,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(502);

    const otpAfter = await prisma.otpVerification.count({
      where: { identifier: testUser.email, purpose: OtpPurpose.LOGIN },
    });
    expect(otpAfter).toBe(otpBefore);

    // Immediate retry once provider recovers succeeds without phantom cooldown block
    mockSendBehavior = 'success';
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: testUser.email,
        password: testUser.password,
        otpChannel: OtpChannel.EMAIL,
      })
      .expect(200);

    errSpy.mockRestore();
  });

  it('9b. Never allows local OTP sink fallback in production mode', async () => {
    const fakeConfig = new ConfigService({
      NODE_ENV: 'production',
      OTP_DELIVERY_MODE: 'local',
      EMAIL_PROVIDER: 'local',
    });
    expect(resolveEmailProviderMode(fakeConfig)).toBe('unconfigured');

    const logger = app.get(StructuredLoggerService);
    const localAdapter = new LocalDevOtpDeliveryAdapter(fakeConfig, logger);
    const resend = new ResendEmailOtpAdapter(fakeConfig, logger);
    const composite = new CompositeOtpDeliveryAdapter(
      fakeConfig,
      logger,
      localAdapter,
      resend,
    );

    await expect(
      composite.sendOtp({
        identifier: 'prod.user@example.com',
        channel: OtpChannel.EMAIL,
        purpose: OtpPurpose.LOGIN,
        code: '123456',
        expiresInMinutes: 10,
      }),
    ).rejects.toThrow(/not configured/i);
  });
});
