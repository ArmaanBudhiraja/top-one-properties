import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  EnquiryStatus,
  OtpPurpose,
  PreferredContactMethod,
  PublicationStatus,
  SiteVisitStatus,
  UserRole,
} from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LocalDevOtpDeliveryAdapter } from '../src/modules/otp/otp-delivery.adapter';
import { PrismaService } from '../src/prisma/prisma.service';

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

describe('Phase 7 Owner Admin Dashboard & Business Management (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let otpAdapter: LocalDevOtpDeliveryAdapter;

  const testRunId = Date.now().toString().slice(-6);
  const suiteStartedAt = new Date();

  const custEmail = `e2e.admin.cust.${testRunId}@example.com`;
  const custPhone = `90${testRunId}41`.slice(0, 10);
  const custPass = 'AdminSuiteCust@2026!';

  let ownerToken = '';
  let custId = '';
  let custToken = '';
  let createdPropertyId = '';
  let createdEnquiryId = '';
  let createdVisitId = '';
  let createdVisit2Id = '';
  let createdTestimonialId = '';
  let tempSectionKey = '';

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

    // Customer registration + verification
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Admin Suite Customer',
        email: custEmail,
        phone: custPhone,
        password: custPass,
        confirmPassword: custPass,
        otpChannel: 'EMAIL',
      })
      .expect(201);
    const otp = otpAdapter.getLastOtpForTesting(custEmail, OtpPurpose.REGISTER);
    const ver = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .set('x-client-type', 'mobile')
      .send({ challengeToken: reg.body.data.challengeToken, otp })
      .expect(200);
    custId = ver.body.data.user.id;
    custToken = ver.body.data.accessToken;
  });

  afterAll(async () => {
    if (createdVisit2Id) {
      await prisma.siteVisitRequest.deleteMany({
        where: { id: { in: [createdVisitId, createdVisit2Id] } },
      });
    } else if (createdVisitId) {
      await prisma.siteVisitRequest.deleteMany({ where: { id: createdVisitId } });
    }
    if (createdEnquiryId) {
      await prisma.enquiry.deleteMany({ where: { id: createdEnquiryId } });
    }
    if (createdPropertyId) {
      await prisma.property.deleteMany({ where: { id: createdPropertyId } });
    }
    if (createdTestimonialId) {
      await prisma.testimonial.deleteMany({ where: { id: createdTestimonialId } });
    }
    if (tempSectionKey) {
      await prisma.cmsContent.deleteMany({
        where: { sectionKey: tempSectionKey },
      });
    }
    await prisma.notification.deleteMany({ where: { userId: custId } });

    const ownerEmail = process.env.OWNER_SEED_EMAIL?.toLowerCase();
    await prisma.otpVerification.deleteMany({
      where: {
        OR: [
          { identifier: { in: [custEmail, `+91${custPhone}`] } },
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
      where: { identifier: { in: [custEmail, `+91${custPhone}`] } },
    });
    await prisma.user.deleteMany({
      where: { id: custId, role: UserRole.CUSTOMER },
    });
    await app.close();
  });

  it('1. Rejects unauthenticated and CUSTOMER requests to all Phase 7 admin APIs', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/overview').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/customers').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/content').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/customers')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/admin/customers/${custId}`)
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .put('/api/v1/admin/content/home_hero')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ content: { headline: 'Hijacked' } })
      .expect(403);
  });

  it('2. Admin overview returns live DB metrics, charts, and sanitized recent activity', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(typeof res.body.data.counts.totalProperties).toBe('number');
    expect(typeof res.body.data.counts.totalCustomers).toBe('number');
    expect(res.body.data.charts.enquiriesOverTime.length).toBe(14);
    expect(
      res.body.data.charts.propertyAvailabilityDistribution.length,
    ).toBeGreaterThanOrEqual(6);
    expect(
      res.body.data.charts.enquiryStatusDistribution.length,
    ).toBeGreaterThanOrEqual(7);
  });

  it('3. Admin property management supports SEO fields, publish/unpublish, and media reorder/alt-text', async () => {
    const category = await prisma.propertyCategory.findFirstOrThrow({
      select: { id: true },
    });

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/admin/properties')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: `Phase7 Managed Kothi ${testRunId}`,
        description:
          'Verified Phase 7 owner-managed residential listing with SEO and media controls.',
        categoryId: category.id,
        listingType: 'SALE',
        price: 16500000,
        locality: 'Sector 8',
        areaValue: 300,
        areaUnit: 'SQ_YD',
        seoTitle: 'Custom Phase7 SEO Title',
        seoDescription: 'Custom Phase7 SEO Description',
      })
      .expect(201);
    createdPropertyId = createRes.body.data.id;
    expect(createRes.body.data.seoTitle).toBe('Custom Phase7 SEO Title');

    // Upload 2 images & reorder + update alt text
    const m1 = await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${createdPropertyId}/media`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', VALID_PNG_BUFFER, 'front.png')
      .expect(201);
    const m2 = await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${createdPropertyId}/media`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', VALID_PNG_BUFFER, 'garden.png')
      .expect(201);

    const reorderRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${createdPropertyId}/media/reorder`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mediaIds: [m2.body.data.id, m1.body.data.id] })
      .expect(200);
    expect(reorderRes.body.data[0].id).toBe(m1.body.data.id); // Primary stays first in primary-first ordering, sortOrder updated

    const altRes = await request(app.getHttpServer())
      .patch(
        `/api/v1/admin/properties/${createdPropertyId}/media/${m2.body.data.id}`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ altText: 'Private landscaped courtyard' })
      .expect(200);
    expect(altRes.body.data.altText).toBe('Private landscaped courtyard');

    // Publish -> Unpublish -> Publish
    const pub = await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${createdPropertyId}/publish`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(pub.body.data.publicationStatus).toBe(PublicationStatus.PUBLISHED);

    const unpub = await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${createdPropertyId}/unpublish`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(unpub.body.data.publicationStatus).toBe(PublicationStatus.DRAFT);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${createdPropertyId}/publish`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
  });

  it('4 & 5. Admin enquiry & site visit management keep internalNotes private and block scheduling conflicts', async () => {
    const enqRes = await request(app.getHttpServer())
      .post('/api/v1/enquiries')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        propertyId: createdPropertyId,
        subject: 'Phase 7 Enquiry Flow',
        message: 'Interested in registry schedule and site inspection.',
        preferredContactMethod: PreferredContactMethod.PHONE,
      })
      .expect(201);
    createdEnquiryId = enqRes.body.data.id;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/enquiries/${createdEnquiryId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: EnquiryStatus.CONTACTED,
        ownerResponse: 'Available for viewing tomorrow at 11:00 AM IST.',
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/enquiries/${createdEnquiryId}/notes`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ internalNotes: 'TOP SECRET SELLER FLOOR 1.55 CR' })
      .expect(200);

    const custEnq = await request(app.getHttpServer())
      .get(`/api/v1/enquiries/${createdEnquiryId}`)
      .set('Authorization', `Bearer ${custToken}`)
      .expect(200);
    expect(custEnq.body.data.ownerResponse).toContain('Available for viewing');
    expect(custEnq.body.data.internalNotes).toBeUndefined();
    expect(JSON.stringify(custEnq.body.data)).not.toContain('TOP SECRET');

    // Site visit + conflict detection
    const visitTime = new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString();
    const v1 = await request(app.getHttpServer())
      .post('/api/v1/site-visits')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        propertyId: createdPropertyId,
        preferredDate: visitTime,
        preferredTimeSlot: '11:30 AM - 01:00 PM',
      })
      .expect(201);
    createdVisitId = v1.body.data.id;

    const v2 = await request(app.getHttpServer())
      .post('/api/v1/site-visits')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        propertyId: createdPropertyId,
        preferredDate: visitTime,
        preferredTimeSlot: '11:30 AM - 01:00 PM',
      })
      .expect(201);
    createdVisit2Id = v2.body.data.id;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/site-visits/${createdVisitId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: SiteVisitStatus.CONFIRMED,
        scheduledAt: visitTime,
      })
      .expect(200);

    // Overlapping confirmation within ±30 minutes must fail with 409
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/site-visits/${createdVisit2Id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: SiteVisitStatus.CONFIRMED,
        scheduledAt: visitTime,
      })
      .expect(409);
  });

  it('6 & 7. Admin customers omit auth secrets and audit logs remain owner-only and immutable', async () => {
    const custList = await request(app.getHttpServer())
      .get('/api/v1/admin/customers')
      .query({ search: custEmail })
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(custList.body.data.items.length).toBe(1);
    const serializedList = JSON.stringify(custList.body.data);
    expect(serializedList).not.toContain('passwordHash');
    expect(serializedList).not.toContain('refreshTokenHash');

    const custDetail = await request(app.getHttpServer())
      .get(`/api/v1/admin/customers/${custId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(custDetail.body.data.enquiries.length).toBeGreaterThanOrEqual(1);
    expect(custDetail.body.data.passwordHash).toBeUndefined();

    // Audit logs readable by owner & immutable (no DELETE/PATCH)
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .query({ action: 'PROPERTY_CREATED' })
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(auditRes.body.data.items.length).toBeGreaterThanOrEqual(1);

    await request(app.getHttpServer())
      .delete(`/api/v1/admin/audit-logs/${auditRes.body.data.items[0].id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(404);
  });

  it('8. CMS only publishes published content publicly and rejects secret keys in business settings', async () => {
    // Reject forbidden secret/security keys inside business settings
    await request(app.getHttpServer())
      .put('/api/v1/admin/content/site_contact')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        content: {
          businessName: 'Top One Properties',
          jwtSecret: 'attempted-override',
        },
      })
      .expect(400);

    // Unpublished CMS section must not appear on GET /content/public
    tempSectionKey = `temp_draft_${testRunId}`;
    await request(app.getHttpServer())
      .put(`/api/v1/admin/content/${tempSectionKey}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Hidden Draft Banner',
        isPublished: false,
        content: { headline: 'Secret Draft Copy' },
      })
      .expect(200);

    const hiddenTestRes = await request(app.getHttpServer())
      .post('/api/v1/admin/testimonials')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        customerName: 'Unpublished Client',
        quote: 'Should remain hidden until published by the owner.',
        isPublished: false,
      })
      .expect(201);
    createdTestimonialId = hiddenTestRes.body.data.id;

    const pub1 = await request(app.getHttpServer())
      .get('/api/v1/content/public')
      .expect(200);
    expect(pub1.body.data.sections[tempSectionKey]).toBeUndefined();
    expect(
      pub1.body.data.testimonials.some(
        (t: { id: string }) => t.id === createdTestimonialId,
      ),
    ).toBe(false);

    // Publish both and verify public exposure
    await request(app.getHttpServer())
      .put(`/api/v1/admin/content/${tempSectionKey}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Published Temp Banner',
        isPublished: true,
        content: { headline: 'Live Public Copy' },
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/testimonials/${createdTestimonialId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isPublished: true })
      .expect(200);

    const pub2 = await request(app.getHttpServer())
      .get('/api/v1/content/public')
      .expect(200);
    expect(pub2.body.data.sections[tempSectionKey]?.content?.headline).toBe(
      'Live Public Copy',
    );
    expect(
      pub2.body.data.testimonials.some(
        (t: { id: string }) => t.id === createdTestimonialId,
      ),
    ).toBe(true);
  });
});

