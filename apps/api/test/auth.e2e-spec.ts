import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { OtpPurpose, UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LocalDevOtpDeliveryAdapter } from '../src/modules/otp/otp-delivery.adapter';
import { PrismaService } from '../src/prisma/prisma.service';

function extractCookie(
  setCookieHeaders: string[] | string | undefined,
  name: string,
): string | null {
  if (!setCookieHeaders) return null;
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : [setCookieHeaders];
  for (const raw of list) {
    const [pair] = raw.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key === name) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

describe('Phase 2 Authentication & Security (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let otpAdapter: LocalDevOtpDeliveryAdapter;

  const testRunId = Date.now().toString().slice(-6);
  const suiteStartedAt = new Date();
  const createdEmails: string[] = [];

  const customerA = {
    name: 'Aarav Sharma',
    email: `e2e.custa.${testRunId}@example.com`,
    phone: `98${testRunId}01`.slice(0, 10),
    password: 'StrongUser@2026!',
  };

  const customerB = {
    name: 'Meera Verma',
    email: `e2e.custb.${testRunId}@example.com`,
    phone: `97${testRunId}02`.slice(0, 10),
    password: 'StrongUserB@2026!',
  };

  const smsCustomer = {
    name: 'Rohan Gill',
    email: `e2e.custsms.${testRunId}@example.com`,
    phone: `96${testRunId}03`.slice(0, 10),
    password: 'StrongUserSms@2026!',
  };

  createdEmails.push(customerA.email, customerB.email, smsCustomer.email);

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    otpAdapter = app.get(LocalDevOtpDeliveryAdapter);
  });

  afterAll(async () => {
    // Clean up ONLY test-created customer records (never touch seeded OWNER_ADMIN)
    // and remove only OTP challenges issued by this test run for OWNER_SEED_EMAIL
    const ownerEmail = process.env.OWNER_SEED_EMAIL?.toLowerCase();
    await prisma.otpVerification.deleteMany({
      where: {
        OR: [
          { identifier: { startsWith: 'e2e.cust', mode: 'insensitive' } },
          ...(ownerEmail
            ? [
                {
                  identifier: ownerEmail,
                  purpose: OtpPurpose.LOGIN,
                  createdAt: { gte: suiteStartedAt },
                },
              ]
            : []),
          {
            identifier: {
              in: [
                `+91${customerA.phone}`,
                `+91${customerB.phone}`,
                `+91${smsCustomer.phone}`,
              ],
            },
          },
        ],
      },
    });
    await prisma.loginHistory.deleteMany({
      where: {
        OR: [
          { identifier: { startsWith: 'e2e.cust', mode: 'insensitive' } },
          {
            identifier: {
              in: [
                `+91${customerA.phone}`,
                `+91${customerB.phone}`,
                `+91${smsCustomer.phone}`,
              ],
            },
          },
        ],
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: { startsWith: 'e2e.cust', mode: 'insensitive' },
        role: UserRole.CUSTOMER,
      },
    });
    await app.close();
  });

  it('0. Health endpoint and Swagger OpenAPI spec are available', async () => {
    const healthRes = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(healthRes.body.success).toBe(true);
    expect(healthRes.body.data.database).toBe('connected');

    const docsRes = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    expect(docsRes.body.info.title).toBe('Top One Properties API');
  });

  it('1 & 5. Customer registration hashes password with Argon2id and completes OTP verification', async () => {
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: customerA.name,
        email: customerA.email,
        phone: customerA.phone,
        password: customerA.password,
        confirmPassword: customerA.password,
        otpChannel: 'EMAIL',
      })
      .expect(201);

    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.challengeToken).toBeDefined();
    // OTP must never appear in API response
    expect(JSON.stringify(regRes.body)).not.toContain('codeHash');

    const userInDb = await prisma.user.findUnique({
      where: { email: customerA.email },
    });
    expect(userInDb).toBeTruthy();
    expect(userInDb?.role).toBe(UserRole.CUSTOMER);
    expect(userInDb?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(userInDb?.passwordHash).not.toBe(customerA.password);

    const otp = otpAdapter.getLastOtpForTesting(
      customerA.email,
      OtpPurpose.REGISTER,
    );
    expect(otp).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .send({
        challengeToken: regRes.body.data.challengeToken,
        otp,
      })
      .expect(200);

    expect(verifyRes.body.data.user.role).toBe(UserRole.CUSTOMER);
    expect(verifyRes.body.data.user.status).toBe('ACTIVE');
    // Web mode must set HttpOnly cookies and NOT leak tokens in JSON body
    expect(verifyRes.body.data.accessToken).toBeUndefined();
    const cookies = verifyRes.headers['set-cookie'];
    expect(extractCookie(cookies, 'topone_access')).toBeTruthy();
    expect(extractCookie(cookies, 'topone_refresh')).toBeTruthy();
    expect(extractCookie(cookies, 'topone_csrf')).toBeTruthy();
  });

  it('2. Duplicate email registration is prevented', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Duplicate Email',
        email: customerA.email,
        phone: '9899990001',
        password: customerA.password,
        confirmPassword: customerA.password,
      })
      .expect(409);
  });

  it('3. Duplicate phone registration is prevented even across Indian formatting', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Duplicate Phone',
        email: `unique.${testRunId}@example.com`,
        phone: `0${customerA.phone}`,
        password: customerA.password,
        confirmPassword: customerA.password,
      })
      .expect(409);
  });

  it('4 & 22a. Invalid registration data & privilege escalation role injection are rejected', async () => {
    // Weak password & invalid Indian phone
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Bad User',
        email: 'not-an-email',
        phone: '12345',
        password: 'weak',
        confirmPassword: 'different',
      })
      .expect(400);

    // Attempt to supply role=OWNER_ADMIN during registration
    const escalationRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Escalator',
        email: `escalator.${testRunId}@example.com`,
        phone: '9876543299',
        password: customerA.password,
        confirmPassword: customerA.password,
        role: 'OWNER_ADMIN',
      })
      .expect(400);

    expect(escalationRes.body.success).toBe(false);
  });

  it('8b. SMS OTP registration works via local development adapter', async () => {
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: smsCustomer.name,
        email: smsCustomer.email,
        phone: smsCustomer.phone,
        password: smsCustomer.password,
        confirmPassword: smsCustomer.password,
        otpChannel: 'SMS',
      })
      .expect(201);

    const otp = otpAdapter.getLastOtpForTesting(
      `+91${smsCustomer.phone}`,
      OtpPurpose.REGISTER,
    );
    expect(otp).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .send({
        challengeToken: regRes.body.data.challengeToken,
        otp,
      })
      .expect(200);

    expect(verifyRes.body.data.user.phoneVerifiedAt).toBeTruthy();
  });

  it('7. Invalid password during login is rejected and logged', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: customerA.email,
        password: 'WrongPassword@123',
      })
      .expect(401);

    const failedLog = await prisma.loginHistory.findFirst({
      where: { identifier: customerA.email, success: false },
      orderBy: { createdAt: 'desc' },
    });
    expect(failedLog).toBeTruthy();
    expect(failedLog?.failureReason).toBe('INVALID_CREDENTIALS');
  });

  it('12. OTP resend restrictions enforce cooldown', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: customerA.email,
        password: customerA.password,
      })
      .expect(200);

    // Immediate resend within 60s cooldown must be blocked with 429
    await request(app.getHttpServer())
      .post('/api/v1/auth/resend-otp')
      .send({ challengeToken: loginRes.body.data.challengeToken })
      .expect(429);
  });

  it('9. Expired OTP is rejected', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: customerA.email,
        password: customerA.password,
      })
      .expect(200);

    const otp = otpAdapter.getLastOtpForTesting(
      customerA.email,
      OtpPurpose.LOGIN,
    );

    const latestOtpRow = await prisma.otpVerification.findFirst({
      where: { identifier: customerA.email, purpose: OtpPurpose.LOGIN },
      orderBy: { createdAt: 'desc' },
    });
    expect(latestOtpRow).toBeTruthy();

    await prisma.otpVerification.update({
      where: { id: latestOtpRow!.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: loginRes.body.data.challengeToken,
        otp,
      })
      .expect(400);
  });

  it('11. Incorrect OTP attempt limits lock the OTP after 5 failed tries', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: customerA.email,
        password: customerA.password,
      })
      .expect(200);

    const realOtp = otpAdapter.getLastOtpForTesting(
      customerA.email,
      OtpPurpose.LOGIN,
    );
    const wrongOtp = realOtp === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/verify-login')
        .send({
          challengeToken: loginRes.body.data.challengeToken,
          otp: wrongOtp,
        })
        .expect(400);
    }

    // 6th attempt even with the real OTP must fail
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: loginRes.body.data.challengeToken,
        otp: realOtp,
      })
      .expect(400);
  });

  it('6, 8, 10, 13. Valid login requires OTP before session creation and prevents OTP reuse', async () => {
    const step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: `+91${customerA.phone}`,
        password: customerA.password,
        otpChannel: 'SMS',
      })
      .expect(200);

    // Step 1 must NOT set auth cookies
    expect(step1.headers['set-cookie']).toBeUndefined();

    const otp = otpAdapter.getLastOtpForTesting(
      `+91${customerA.phone}`,
      OtpPurpose.LOGIN,
    );

    const step2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: step1.body.data.challengeToken,
        otp,
      })
      .expect(200);

    expect(step2.body.data.sessionId).toBeDefined();
    expect(extractCookie(step2.headers['set-cookie'], 'topone_access')).toBeTruthy();

    // Reusing the same OTP must fail
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: step1.body.data.challengeToken,
        otp,
      })
      .expect(400);
  });

  it('14 & 15. Session refresh enforces CSRF, rotates refresh token, and revokes on token reuse', async () => {
    const step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: customerA.email, password: customerA.password })
      .expect(200);
    const otp = otpAdapter.getLastOtpForTesting(customerA.email, OtpPurpose.LOGIN);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({ challengeToken: step1.body.data.challengeToken, otp })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'];
    const refresh1 = extractCookie(cookies, 'topone_refresh')!;
    const csrf1 = extractCookie(cookies, 'topone_csrf')!;
    const access1 = extractCookie(cookies, 'topone_access')!;

    // Cookie-based refresh without CSRF header must fail
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`topone_refresh=${refresh1}`])
      .expect(403);

    // Valid refresh rotates refresh token
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [
        `topone_refresh=${refresh1}`,
        `topone_csrf=${csrf1}`,
      ])
      .set('x-csrf-token', csrf1)
      .expect(200);

    const newCookies = refreshRes.headers['set-cookie'];
    const refresh2 = extractCookie(newCookies, 'topone_refresh')!;
    const csrf2 = extractCookie(newCookies, 'topone_csrf')!;
    expect(refresh2).toBeTruthy();
    expect(refresh2).not.toBe(refresh1);

    // Replaying old refresh1 must trigger reuse detection and revoke entire session
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [
        `topone_refresh=${refresh1}`,
        `topone_csrf=${csrf2}`,
      ])
      .set('x-csrf-token', csrf2)
      .expect(401);

    // Even refresh2 and access1 are now invalid because the session was revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [
        `topone_refresh=${refresh2}`,
        `topone_csrf=${csrf2}`,
      ])
      .set('x-csrf-token', csrf2)
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${access1}`])
      .expect(401);
  });

  it('16, 17, 19, 20, 22b. Protected endpoints, IDOR session check, logout, logout-all, and customer->admin block', async () => {
    // Register & activate customerB
    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: customerB.name,
        email: customerB.email,
        phone: customerB.phone,
        password: customerB.password,
        confirmPassword: customerB.password,
      })
      .expect(201);
    const otpB = otpAdapter.getLastOtpForTesting(customerB.email, OtpPurpose.REGISTER);
    const verifyB = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .send({ challengeToken: regB.body.data.challengeToken, otp: otpB })
      .expect(200);
    const sessionBId = verifyB.body.data.sessionId as string;

    // Log in smsCustomer twice (two devices)
    const loginA1Step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: smsCustomer.email, password: smsCustomer.password })
      .expect(200);
    const loginA1 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: loginA1Step1.body.data.challengeToken,
        otp: otpAdapter.getLastOtpForTesting(smsCustomer.email, OtpPurpose.LOGIN),
      })
      .expect(200);

    const accessA1 = extractCookie(loginA1.headers['set-cookie'], 'topone_access')!;
    const csrfA1 = extractCookie(loginA1.headers['set-cookie'], 'topone_csrf')!;

    const loginA2Step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: smsCustomer.email, password: smsCustomer.password })
      .expect(200);
    const loginA2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: loginA2Step1.body.data.challengeToken,
        otp: otpAdapter.getLastOtpForTesting(smsCustomer.email, OtpPurpose.LOGIN),
      })
      .expect(200);
    const accessA2 = extractCookie(loginA2.headers['set-cookie'], 'topone_access')!;
    const csrfA2 = extractCookie(loginA2.headers['set-cookie'], 'topone_csrf')!;

    // 19. Customer can view profile and active sessions
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${accessA1}`])
      .expect(200);
    expect(meRes.body.data.email).toBe(smsCustomer.email);
    expect(meRes.body.data.passwordHash).toBeUndefined();

    const sessionsRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/sessions')
      .set('Cookie', [`topone_access=${accessA1}`])
      .expect(200);
    expect(sessionsRes.body.data.length).toBeGreaterThanOrEqual(2);

    // IDOR check: customerA cannot revoke customerB's session
    await request(app.getHttpServer())
      .delete(`/api/v1/users/me/sessions/${sessionBId}`)
      .set('Cookie', [
        `topone_access=${accessA1}`,
        `topone_csrf=${csrfA1}`,
      ])
      .set('x-csrf-token', csrfA1)
      .expect(404);

    // 22b. Privilege escalation via PATCH /users/me rejected
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', [
        `topone_access=${accessA1}`,
        `topone_csrf=${csrfA1}`,
      ])
      .set('x-csrf-token', csrfA1)
      .send({ role: 'OWNER_ADMIN' })
      .expect(400);

    // 20. Customer cannot access OWNER_ADMIN endpoints
    await request(app.getHttpServer())
      .get('/api/v1/admin/security/overview')
      .set('Cookie', [`topone_access=${accessA1}`])
      .expect(403);

    // 16. Single session logout revokes accessA1 but leaves accessA2 active
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', [
        `topone_access=${accessA1}`,
        `topone_csrf=${csrfA1}`,
      ])
      .set('x-csrf-token', csrfA1)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${accessA1}`])
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${accessA2}`])
      .expect(200);

    // 17. Logout all revokes remaining active sessions
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout-all')
      .set('Cookie', [
        `topone_access=${accessA2}`,
        `topone_csrf=${csrfA2}`,
      ])
      .set('x-csrf-token', csrfA2)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${accessA2}`])
      .expect(401);
  });

  it('18. Forgot password (no user enumeration) and OTP password reset revoke sessions', async () => {
    // Log in customerB to have an active session before reset
    const loginStep1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: customerB.email, password: customerB.password })
      .expect(200);
    const loginStep2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: loginStep1.body.data.challengeToken,
        otp: otpAdapter.getLastOtpForTesting(customerB.email, OtpPurpose.LOGIN),
      })
      .expect(200);
    const activeAccessB = extractCookie(
      loginStep2.headers['set-cookie'],
      'topone_access',
    )!;

    const unknownForgot = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: 'nobody.not.here@example.com' })
      .expect(200);

    const knownForgot = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: customerB.email })
      .expect(200);

    // Responses must be identical to prevent user enumeration
    expect(unknownForgot.body.data).toEqual(knownForgot.body.data);

    const resetOtp = otpAdapter.getLastOtpForTesting(
      customerB.email,
      OtpPurpose.RESET_PASSWORD,
    );
    const newPassword = 'ResetStrongUserB@2026!';

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        identifier: customerB.email,
        otp: resetOtp,
        newPassword,
        confirmPassword: newPassword,
      })
      .expect(200);

    // Previously active session must now be revoked
    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${activeAccessB}`])
      .expect(401);

    // Old password must fail; new password succeeds
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: customerB.email, password: customerB.password })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: customerB.email, password: newPassword })
      .expect(200);
  });

  it('18b. Change password verifies current password and revokes other active sessions', async () => {
    const newPassword = 'ResetStrongUserB@2026!';
    const changedPassword = 'ChangedStrongUserB@2026!';

    // Session 1
    const s1Step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: customerB.email, password: newPassword })
      .expect(200);
    const s1Step2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: s1Step1.body.data.challengeToken,
        otp: otpAdapter.getLastOtpForTesting(customerB.email, OtpPurpose.LOGIN),
      })
      .expect(200);
    const accessS1 = extractCookie(s1Step2.headers['set-cookie'], 'topone_access')!;
    const csrfS1 = extractCookie(s1Step2.headers['set-cookie'], 'topone_csrf')!;

    // Session 2 (other device)
    const s2Step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: customerB.email, password: newPassword })
      .expect(200);
    const s2Step2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .send({
        challengeToken: s2Step1.body.data.challengeToken,
        otp: otpAdapter.getLastOtpForTesting(customerB.email, OtpPurpose.LOGIN),
      })
      .expect(200);
    const accessS2 = extractCookie(s2Step2.headers['set-cookie'], 'topone_access')!;

    // Wrong current password must fail with 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Cookie', [`topone_access=${accessS1}`, `topone_csrf=${csrfS1}`])
      .set('x-csrf-token', csrfS1)
      .send({
        currentPassword: 'WrongCurrent@2026!',
        newPassword: changedPassword,
        confirmPassword: changedPassword,
      })
      .expect(401);

    // Valid change-password keeps S1 active and revokes S2
    await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Cookie', [`topone_access=${accessS1}`, `topone_csrf=${csrfS1}`])
      .set('x-csrf-token', csrfS1)
      .send({
        currentPassword: newPassword,
        newPassword: changedPassword,
        confirmPassword: changedPassword,
      })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${accessS1}`])
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', [`topone_access=${accessS2}`])
      .expect(401);
  });

  it('21. Seeded OWNER_ADMIN can authenticate via 2-step login and access admin endpoints (mobile bearer compatible)', async () => {
    const ownerEmail = process.env.OWNER_SEED_EMAIL!;
    const ownerPassword = process.env.OWNER_SEED_PASSWORD!;

    const step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: ownerEmail,
        password: ownerPassword,
        otpChannel: 'EMAIL',
      })
      .expect(200);

    const ownerOtp = otpAdapter.getLastOtpForTesting(
      ownerEmail.toLowerCase(),
      OtpPurpose.LOGIN,
    );

    // Also verifies mobile Bearer token transport compatibility
    const step2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .set('x-client-type', 'mobile')
      .send({
        challengeToken: step1.body.data.challengeToken,
        otp: ownerOtp,
      })
      .expect(200);

    expect(step2.body.data.user.role).toBe(UserRole.OWNER_ADMIN);
    expect(step2.body.data.accessToken).toBeDefined();
    expect(step2.body.data.refreshToken).toBeDefined();

    const adminRes = await request(app.getHttpServer())
      .get('/api/v1/admin/security/overview')
      .set('Authorization', `Bearer ${step2.body.data.accessToken}`)
      .expect(200);

    expect(adminRes.body.data.ownerName).toBeDefined();

    // Clean up test owner session via logout
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${step2.body.data.accessToken}`)
      .expect(200);
  });
});
