import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AccountStatus,
  OtpPurpose,
  PreferredContactMethod,
  PublicationStatus,
  SiteVisitStatus,
  ThemePreference,
  UserRole,
} from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LocalDevOtpDeliveryAdapter } from '../src/modules/otp/otp-delivery.adapter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 6 Customer Dashboard & Account Experience (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let otpAdapter: LocalDevOtpDeliveryAdapter;

  const testRunId = Date.now().toString().slice(-6);
  const suiteStartedAt = new Date();

  const custAEmail = `e2e.dash.a.${testRunId}@example.com`;
  const custAPhone = `92${testRunId}31`.slice(0, 10);
  const custANewEmail = `e2e.dash.a.new.${testRunId}@example.com`;
  const custBEmail = `e2e.dash.b.${testRunId}@example.com`;
  const custBPhone = `91${testRunId}32`.slice(0, 10);
  const custAPass = 'DashPassA@2026!';
  const custBPass = 'DashPassB@2026!';

  let ownerToken = '';
  let custAId = '';
  let custAToken = '';
  let custBId = '';
  let custBToken = '';
  let publishedPropId = '';
  let draftPropId = '';

  const createdEnquiryIds: string[] = [];
  const createdVisitIds: string[] = [];

  async function registerAndVerifyCustomer(
    name: string,
    email: string,
    phone: string,
    password: string,
  ) {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name,
        email,
        phone,
        password,
        confirmPassword: password,
        otpChannel: 'EMAIL',
      })
      .expect(201);

    const otp = otpAdapter.getLastOtpForTesting(email, OtpPurpose.REGISTER);
    const ver = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .set('x-client-type', 'mobile')
      .send({ challengeToken: reg.body.data.challengeToken, otp })
      .expect(200);

    return {
      userId: ver.body.data.user.id as string,
      accessToken: ver.body.data.accessToken as string,
    };
  }

  async function loginCustomerMobile(identifier: string, password: string) {
    const step1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier, password, otpChannel: 'EMAIL' })
      .expect(200);
    const otp = otpAdapter.getLastOtpForTesting(identifier, OtpPurpose.LOGIN);
    const step2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .set('x-client-type', 'mobile')
      .send({ challengeToken: step1.body.data.challengeToken, otp })
      .expect(200);
    return {
      accessToken: step2.body.data.accessToken as string,
      sessionId: step2.body.data.sessionId as string,
    };
  }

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

    // Owner login
    const ownerEmail = process.env.OWNER_SEED_EMAIL!.toLowerCase();
    const ownerPassword = process.env.OWNER_SEED_PASSWORD!;
    const o1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: ownerEmail, password: ownerPassword, otpChannel: 'EMAIL' })
      .expect(200);
    const oOtp = otpAdapter.getLastOtpForTesting(ownerEmail, OtpPurpose.LOGIN);
    const o2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .set('x-client-type', 'mobile')
      .send({ challengeToken: o1.body.data.challengeToken, otp: oOtp })
      .expect(200);
    ownerToken = o2.body.data.accessToken;

    const a = await registerAndVerifyCustomer(
      'Dash Customer A',
      custAEmail,
      custAPhone,
      custAPass,
    );
    custAId = a.userId;
    custAToken = a.accessToken;

    const b = await registerAndVerifyCustomer(
      'Dash Customer B',
      custBEmail,
      custBPhone,
      custBPass,
    );
    custBId = b.userId;
    custBToken = b.accessToken;

    const pubProp = await prisma.property.findFirstOrThrow({
      where: { publicationStatus: PublicationStatus.PUBLISHED, deletedAt: null },
      select: { id: true },
    });
    publishedPropId = pubProp.id;

    // Create a temporary draft property to verify save/history protections
    const category = await prisma.propertyCategory.findFirstOrThrow({
      select: { id: true },
    });
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/admin/properties')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: `Draft Phase6 Prop ${testRunId}`,
        description:
          'Temporary draft listing used strictly to test customer saved property restrictions.',
        categoryId: category.id,
        listingType: 'SALE',
        price: 7500000,
        locality: 'Sector 7',
        areaValue: 250,
        areaUnit: 'SQ_YD',
      })
      .expect(201);
    draftPropId = draftRes.body.data.id;
  });

  afterAll(async () => {
    if (createdVisitIds.length > 0) {
      await prisma.siteVisitRequest.deleteMany({
        where: { id: { in: createdVisitIds } },
      });
    }
    if (createdEnquiryIds.length > 0) {
      await prisma.enquiry.deleteMany({
        where: { id: { in: createdEnquiryIds } },
      });
    }
    if (draftPropId) {
      await prisma.property.deleteMany({ where: { id: draftPropId } });
    }
    await prisma.notification.deleteMany({
      where: { userId: { in: [custAId, custBId] } },
    });
    const ownerEmail = process.env.OWNER_SEED_EMAIL?.toLowerCase();
    await prisma.otpVerification.deleteMany({
      where: {
        OR: [
          {
            identifier: {
              in: [
                custAEmail,
                custANewEmail,
                `+91${custAPhone}`,
                custBEmail,
                `+91${custBPhone}`,
              ],
            },
          },
          ...(ownerEmail
            ? [
                {
                  identifier: ownerEmail,
                  purpose: OtpPurpose.LOGIN,
                  createdAt: { gte: suiteStartedAt },
                },
              ]
            : []),
        ],
      },
    });
    await prisma.loginHistory.deleteMany({
      where: {
        identifier: {
          in: [
            custAEmail,
            custANewEmail,
            `+91${custAPhone}`,
            custBEmail,
            `+91${custBPhone}`,
          ],
        },
      },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [custAId, custBId] }, role: UserRole.CUSTOMER },
    });
    await app.close();
  });

  it('1. Rejects unauthenticated access to all customer dashboard endpoints', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users/me/dashboard')
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/users/me/saved-properties')
      .expect(401);
    await request(app.getHttpServer())
      .post(`/api/v1/users/me/saved-properties/${publishedPropId}`)
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/users/me/recently-viewed')
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/users/me/delete-account')
      .send({ currentPassword: 'x', confirmationText: 'DELETE' })
      .expect(401);
  });

  it('2 & 3. Saved properties & recently viewed enforce published check, deduplication, and strict customer isolation', async () => {
    // Draft listing cannot be saved
    await request(app.getHttpServer())
      .post(`/api/v1/users/me/saved-properties/${draftPropId}`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(404);

    // Save published property + idempotent duplicate save
    await request(app.getHttpServer())
      .post(`/api/v1/users/me/saved-properties/${publishedPropId}`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/users/me/saved-properties/${publishedPropId}`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);

    const savedA = await request(app.getHttpServer())
      .get('/api/v1/users/me/saved-properties')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(savedA.body.data.length).toBe(1);
    expect(savedA.body.data[0].isAvailable).toBe(true);
    expect(savedA.body.data[0].property.id).toBe(publishedPropId);

    // Customer B does NOT see Customer A's saved properties
    const savedB = await request(app.getHttpServer())
      .get('/api/v1/users/me/saved-properties')
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(200);
    expect(savedB.body.data.length).toBe(0);

    // Customer B cannot unsave Customer A's saved record (Customer A retains theirs)
    await request(app.getHttpServer())
      .delete(`/api/v1/users/me/saved-properties/${publishedPropId}`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(200);

    const savedAAfterB = await request(app.getHttpServer())
      .get('/api/v1/users/me/saved-properties/ids')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(savedAAfterB.body.data.propertyIds).toContain(publishedPropId);

    // Record recently viewed + deduplication inside 60s window
    const v1 = await request(app.getHttpServer())
      .post(`/api/v1/users/me/recently-viewed/${publishedPropId}`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(v1.body.data.recorded).toBe(true);

    const v2 = await request(app.getHttpServer())
      .post(`/api/v1/users/me/recently-viewed/${publishedPropId}`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(v2.body.data.deduplicated).toBe(true);

    // Isolated from Customer B
    const histB = await request(app.getHttpServer())
      .get('/api/v1/users/me/recently-viewed')
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(200);
    expect(histB.body.data.length).toBe(0);

    // Clear history for Customer A works cleanly
    await request(app.getHttpServer())
      .delete('/api/v1/users/me/recently-viewed')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);

    const histAAfterClear = await request(app.getHttpServer())
      .get('/api/v1/users/me/recently-viewed')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(histAAfterClear.body.data.length).toBe(0);
  });

  it('4 & 5. Dashboard overview aggregates real customer data, excludes internalNotes, and isolates across customers', async () => {
    const enqRes = await request(app.getHttpServer())
      .post('/api/v1/enquiries')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropId,
        subject: 'Dashboard Aggregation Enquiry',
        message: 'Interested in verifying dimensions and immediate registry availability.',
        preferredContactMethod: PreferredContactMethod.PHONE,
      })
      .expect(201);
    createdEnquiryIds.push(enqRes.body.data.id);

    // Owner adds private internal note (must stay hidden in dashboard overview)
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/enquiries/${enqRes.body.data.id}/notes`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ internalNotes: 'CONFIDENTIAL OWNER NOTE' })
      .expect(200);

    const futureIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
    const visRes = await request(app.getHttpServer())
      .post('/api/v1/site-visits')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropId,
        preferredDate: futureIso,
        preferredTimeSlot: '11:30 AM - 01:00 PM',
      })
      .expect(201);
    createdVisitIds.push(visRes.body.data.id);

    const dashA = await request(app.getHttpServer())
      .get('/api/v1/users/me/dashboard')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);

    expect(dashA.body.data.counts.activeEnquiries).toBeGreaterThanOrEqual(1);
    expect(dashA.body.data.counts.upcomingSiteVisits).toBeGreaterThanOrEqual(1);
    expect(dashA.body.data.counts.savedProperties).toBe(1);
    expect(dashA.body.data.recentEnquiries[0].internalNotes).toBeUndefined();
    expect(JSON.stringify(dashA.body.data)).not.toContain(
      'CONFIDENTIAL OWNER NOTE',
    );

    // Customer B sees 0 active enquiries, 0 visits, 0 saved
    const dashB = await request(app.getHttpServer())
      .get('/api/v1/users/me/dashboard')
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(200);
    expect(dashB.body.data.counts.activeEnquiries).toBe(0);
    expect(dashB.body.data.counts.upcomingSiteVisits).toBe(0);
    expect(dashB.body.data.counts.savedProperties).toBe(0);
  });

  it('6. Profile update allows name/theme, blocks role escalation, and enforces password + OTP verification on contact changes', async () => {
    // Reject unexpected role escalation field via forbidNonWhitelisted
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ name: 'Hacker Name', role: UserRole.OWNER_ADMIN })
      .expect(400);

    const profRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        name: 'Dash Customer A Updated',
        themePreference: ThemePreference.DARK,
      })
      .expect(200);
    expect(profRes.body.data.name).toBe('Dash Customer A Updated');
    expect(profRes.body.data.themePreference).toBe(ThemePreference.DARK);
    expect(profRes.body.data.role).toBe(UserRole.CUSTOMER);

    // Contact change requires correct current password
    await request(app.getHttpServer())
      .post('/api/v1/users/me/contact-change/initiate')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        type: 'EMAIL',
        value: custANewEmail,
        currentPassword: 'WrongPassword@123!',
      })
      .expect(401);

    // Reject duplicate email already held by Customer B
    await request(app.getHttpServer())
      .post('/api/v1/users/me/contact-change/initiate')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        type: 'EMAIL',
        value: custBEmail,
        currentPassword: custAPass,
      })
      .expect(409);

    // Initiate valid OTP email change
    const initRes = await request(app.getHttpServer())
      .post('/api/v1/users/me/contact-change/initiate')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        type: 'EMAIL',
        value: custANewEmail,
        currentPassword: custAPass,
      })
      .expect(200);

    const verifyOtp = otpAdapter.getLastOtpForTesting(
      custANewEmail,
      OtpPurpose.VERIFY_CONTACT,
    );
    expect(verifyOtp).toBeDefined();

    // Customer B cannot hijack Customer A's contact change challenge (IDOR)
    await request(app.getHttpServer())
      .post('/api/v1/users/me/contact-change/verify')
      .set('Authorization', `Bearer ${custBToken}`)
      .send({
        challengeToken: initRes.body.data.challengeToken,
        otp: verifyOtp,
      })
      .expect(403);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/users/me/contact-change/verify')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        challengeToken: initRes.body.data.challengeToken,
        otp: verifyOtp,
      })
      .expect(200);
    expect(verifyRes.body.data.email).toBe(custANewEmail);
  });

  it('7. Session management supports revoke-others while keeping current session active', async () => {
    const secondLogin = await loginCustomerMobile(custBEmail, custBPass);

    const sessionsBefore = await request(app.getHttpServer())
      .get('/api/v1/users/me/sessions')
      .set('Authorization', `Bearer ${secondLogin.accessToken}`)
      .expect(200);
    expect(sessionsBefore.body.data.length).toBeGreaterThanOrEqual(2);

    const revokeOthers = await request(app.getHttpServer())
      .post('/api/v1/users/me/sessions/revoke-others')
      .set('Authorization', `Bearer ${secondLogin.accessToken}`)
      .expect(200);
    expect(revokeOthers.body.data.revokedSessions).toBeGreaterThanOrEqual(1);

    // Original custBToken was revoked; secondLogin stays valid
    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${secondLogin.accessToken}`)
      .expect(200);

    custBToken = secondLogin.accessToken;
  });

  it('8. Account deletion requires password + DELETE confirmation, protects OWNER_ADMIN, soft-deletes user, revokes sessions, and retains audit/enquiry data', async () => {
    // Owner cannot self-delete via customer deletion endpoint
    await request(app.getHttpServer())
      .post('/api/v1/users/me/delete-account')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        currentPassword: process.env.OWNER_SEED_PASSWORD!,
        confirmationText: 'DELETE',
      })
      .expect(403);

    // Wrong confirmation text rejected
    await request(app.getHttpServer())
      .post('/api/v1/users/me/delete-account')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        currentPassword: custAPass,
        confirmationText: 'REMOVE',
      })
      .expect(400);

    // Valid deletion for Customer A
    await request(app.getHttpServer())
      .post('/api/v1/users/me/delete-account')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        currentPassword: custAPass,
        confirmationText: 'DELETE',
        reason: 'Purchased property elsewhere',
      })
      .expect(200);

    // Session immediately rejected after account deletion
    await request(app.getHttpServer())
      .get('/api/v1/users/me/dashboard')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(401);

    // Database check: User is soft-deleted (DELETED), open visits cancelled, enquiry & audit preserved
    const deletedUser = await prisma.user.findUniqueOrThrow({
      where: { id: custAId },
      select: { status: true, deletedAt: true, deletionReason: true },
    });
    expect(deletedUser.status).toBe(AccountStatus.DELETED);
    expect(deletedUser.deletedAt).not.toBeNull();
    expect(deletedUser.deletionReason).toBe('Purchased property elsewhere');

    const preservedEnquiry = await prisma.enquiry.findUnique({
      where: { id: createdEnquiryIds[0] },
    });
    expect(preservedEnquiry).not.toBeNull();

    const cancelledVisit = await prisma.siteVisitRequest.findUnique({
      where: { id: createdVisitIds[0] },
    });
    expect(cancelledVisit?.status).toBe(SiteVisitStatus.CANCELLED);

    const auditEntry = await prisma.auditLog.findFirst({
      where: { actorId: custAId, action: 'ACCOUNT_DELETED_BY_USER' },
    });
    expect(auditEntry).not.toBeNull();
  });
});

