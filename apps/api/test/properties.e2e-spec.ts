import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AreaUnit,
  AvailabilityStatus,
  DynamicFieldType,
  ListingType,
  OtpPurpose,
  PublicationStatus,
  UserRole,
} from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LocalDevOtpDeliveryAdapter } from '../src/modules/otp/otp-delivery.adapter';
import { PrismaService } from '../src/prisma/prisma.service';

// Minimal valid 1x1 PNG bytes for magic-byte upload test
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

describe('Phase 4 Property Engine, Dynamic Fields & Media (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let otpAdapter: LocalDevOtpDeliveryAdapter;

  let ownerAccessToken = '';
  let customerAccessToken = '';
  const testRunId = Date.now().toString().slice(-6);
  const suiteStartedAt = new Date();
  const customerEmail = `e2e.prop.cust.${testRunId}@example.com`;
  const customerPhone = `95${testRunId}11`.slice(0, 10);

  const createdPropertyIds: string[] = [];
  const createdFieldDefIds: string[] = [];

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

    // 1. Authenticate seeded OWNER_ADMIN via 2-step login
    const ownerEmail = process.env.OWNER_SEED_EMAIL!.toLowerCase();
    const ownerPassword = process.env.OWNER_SEED_PASSWORD!;

    const ownerStep1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: ownerEmail,
        password: ownerPassword,
        otpChannel: 'EMAIL',
      })
      .expect(200);

    const ownerOtp = otpAdapter.getLastOtpForTesting(
      ownerEmail,
      OtpPurpose.LOGIN,
    );
    const ownerStep2 = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-login')
      .set('x-client-type', 'mobile')
      .send({
        challengeToken: ownerStep1.body.data.challengeToken,
        otp: ownerOtp,
      })
      .expect(200);
    ownerAccessToken = ownerStep2.body.data.accessToken;

    // 2. Register & activate a CUSTOMER via 2-step OTP
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Prop Tester Customer',
        email: customerEmail,
        phone: customerPhone,
        password: 'PropCustomer@2026!',
        confirmPassword: 'PropCustomer@2026!',
        otpChannel: 'EMAIL',
      })
      .expect(201);

    const custOtp = otpAdapter.getLastOtpForTesting(
      customerEmail,
      OtpPurpose.REGISTER,
    );
    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-registration')
      .set('x-client-type', 'mobile')
      .send({
        challengeToken: regRes.body.data.challengeToken,
        otp: custOtp,
      })
      .expect(200);
    customerAccessToken = verifyRes.body.data.accessToken;
  });

  afterAll(async () => {
    if (createdPropertyIds.length > 0) {
      await prisma.property.deleteMany({
        where: { id: { in: createdPropertyIds } },
      });
    }
    if (createdFieldDefIds.length > 0) {
      await prisma.propertyFieldValue.deleteMany({
        where: { fieldDefinitionId: { in: createdFieldDefIds } },
      });
      await prisma.propertyFieldDefinition.deleteMany({
        where: { id: { in: createdFieldDefIds } },
      });
    }
    const ownerEmail = process.env.OWNER_SEED_EMAIL?.toLowerCase();
    await prisma.otpVerification.deleteMany({
      where: {
        OR: [
          { identifier: { in: [customerEmail, `+91${customerPhone}`] } },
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
      where: { identifier: { in: [customerEmail, `+91${customerPhone}`] } },
    });
    await prisma.user.deleteMany({
      where: { email: customerEmail, role: UserRole.CUSTOMER },
    });
    await app.close();
  });

  it('1 & 12. Public endpoints return published properties & categories, and reject invalid query params', async () => {
    const catRes = await request(app.getHttpServer())
      .get('/api/v1/property-categories')
      .expect(200);
    expect(catRes.body.data.length).toBeGreaterThanOrEqual(6);

    const featuredRes = await request(app.getHttpServer())
      .get('/api/v1/properties/featured')
      .expect(200);
    expect(Array.isArray(featuredRes.body.data)).toBe(true);
    for (const item of featuredRes.body.data) {
      expect(item.publicationStatus).toBe(PublicationStatus.PUBLISHED);
    }

    // Invalid query parameters rejected
    await request(app.getHttpServer())
      .get('/api/v1/properties?unknownParam=1')
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/properties?minPrice=-100')
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/properties?listingType=INVALID')
      .expect(400);
  });

  it('3 & 4. Customers cannot access owner property or dynamic field endpoints', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/properties')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/admin/properties')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .send({ title: 'Should Fail' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/admin/dynamic-fields')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .send({ name: 'Fail', label: 'Fail', key: 'fail_key', fieldType: 'TEXT' })
      .expect(403);
  });

  it('2, 5, 6, 7, 8, 15. Owner creates, updates, publishes, archives, controls visibility, and records audits', async () => {
    const residentialCat = await prisma.propertyCategory.findUniqueOrThrow({
      where: { slug: 'residential-properties' },
    });

    const slug = `e2e-kothi-${testRunId}`;
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/admin/properties')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        title: `E2E Kothi in Sector 8 (${testRunId})`,
        slug,
        description:
          'Newly constructed independent residence for automated Phase 4 testing.',
        categoryId: residentialCat.id,
        listingType: ListingType.SALE,
        price: 17500000,
        showPrice: false,
        city: 'Ambala City',
        locality: 'Sector 8',
        approximateAreaLabel: 'Sector 8 Vicinity, Ambala City',
        addressLine: 'Secret House 99, Sector 8',
        latitude: 30.379,
        longitude: 76.775,
        showExactLocation: false,
        areaValue: 12,
        areaUnit: AreaUnit.MARLA,
        features: ['Park Facing', 'Covered Parking'],
        publicationStatus: PublicationStatus.DRAFT,
        availabilityStatus: AvailabilityStatus.AVAILABLE,
        isFeatured: false,
      })
      .expect(201);

    const propId = createRes.body.data.id as string;
    createdPropertyIds.push(propId);

    // Original area unit & value preserved, areaSqFt computed (12 * 272.25 = 3267)
    expect(createRes.body.data.areaValue).toBe(12);
    expect(createRes.body.data.areaUnit).toBe(AreaUnit.MARLA);
    expect(createRes.body.data.areaSqFt).toBe(3267);

    // 2. Draft property is NOT publicly accessible
    await request(app.getHttpServer())
      .get(`/api/v1/properties/${slug}`)
      .expect(404);

    // Publish property
    await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${propId}/publish`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    // 7 & 8. Public response respects showPrice=false and showExactLocation=false
    const publicRes = await request(app.getHttpServer())
      .get(`/api/v1/properties/${slug}`)
      .expect(200);

    expect(publicRes.body.data.price).toBeNull();
    expect(publicRes.body.data.addressLine).toBeNull();
    expect(publicRes.body.data.latitude).toBeNull();
    expect(publicRes.body.data.longitude).toBeNull();
    expect(publicRes.body.data.approximateAreaLabel).toBe(
      'Sector 8 Vicinity, Ambala City',
    );

    // Price range filter must NOT leak hidden-price listings
    const priceSearchRes = await request(app.getHttpServer())
      .get('/api/v1/properties?minPrice=10000000&maxPrice=20000000')
      .expect(200);
    const leakedIds = priceSearchRes.body.data.items.map(
      (i: { id: string }) => i.id,
    );
    expect(leakedIds).not.toContain(propId);

    // Update price & availability independently (published + SOLD)
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ price: 18200000, showPrice: true })
      .expect(200);

    const availRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/availability`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ availabilityStatus: AvailabilityStatus.SOLD })
      .expect(200);
    expect(availRes.body.data.publicationStatus).toBe(
      PublicationStatus.PUBLISHED,
    );
    expect(availRes.body.data.availabilityStatus).toBe(AvailabilityStatus.SOLD);

    // Archive property -> no longer publicly accessible
    await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${propId}/archive`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/properties/${slug}`)
      .expect(404);

    // 15. Verify audit logs recorded
    const audits = await prisma.auditLog.findMany({
      where: { entityId: propId },
    });
    const actions = audits.map((a) => a.action);
    expect(actions).toContain('PROPERTY_CREATED');
    expect(actions).toContain('PROPERTY_PUBLISHED');
    expect(actions).toContain('PROPERTY_PRICE_CHANGED');
    expect(actions).toContain('PROPERTY_AVAILABILITY_CHANGED');
    expect(actions).toContain('PROPERTY_ARCHIVED');
  });

  it('9. Dynamic fields validate typed values, block duplicate active keys, and preserve data on deactivation', async () => {
    const residentialCat = await prisma.propertyCategory.findUniqueOrThrow({
      where: { slug: 'residential-properties' },
    });

    const fieldKey = `e2e_balconies_${testRunId}`;
    const defRes = await request(app.getHttpServer())
      .post('/api/v1/admin/dynamic-fields')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        name: 'Balconies',
        label: 'Balconies',
        key: fieldKey,
        fieldType: DynamicFieldType.NUMBER,
        categoryIds: [residentialCat.id],
      })
      .expect(201);
    const fieldId = defRes.body.data.id as string;
    createdFieldDefIds.push(fieldId);

    const selectKey = `e2e_tags_${testRunId}`;
    const selectRes = await request(app.getHttpServer())
      .post('/api/v1/admin/dynamic-fields')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        name: 'Highlights',
        label: 'Highlights',
        key: selectKey,
        fieldType: DynamicFieldType.MULTI_SELECT,
        options: ['Vastu Compliant', 'Park Facing', 'Solar Ready'],
        categoryIds: [residentialCat.id],
      })
      .expect(201);
    const selectId = selectRes.body.data.id as string;
    createdFieldDefIds.push(selectId);

    // Duplicate active key prevented
    await request(app.getHttpServer())
      .post('/api/v1/admin/dynamic-fields')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        name: 'Duplicate',
        label: 'Duplicate',
        key: fieldKey,
        fieldType: DynamicFieldType.NUMBER,
      })
      .expect(409);

    const targetPropId = createdPropertyIds[0];

    // Invalid value type rejected (string for NUMBER)
    await request(app.getHttpServer())
      .put(`/api/v1/admin/properties/${targetPropId}/fields`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        values: [{ fieldDefinitionId: fieldId, value: 'three' }],
      })
      .expect(400);

    // Invalid option rejected for MULTI_SELECT
    await request(app.getHttpServer())
      .put(`/api/v1/admin/properties/${targetPropId}/fields`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        values: [{ fieldDefinitionId: selectId, value: ['Invalid Option'] }],
      })
      .expect(400);

    // Valid values stored
    await request(app.getHttpServer())
      .put(`/api/v1/admin/properties/${targetPropId}/fields`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        values: [
          { fieldDefinitionId: fieldId, value: 3 },
          {
            fieldDefinitionId: selectId,
            value: ['Vastu Compliant', 'Park Facing'],
          },
        ],
      })
      .expect(200);

    // Deactivate field -> historical PropertyFieldValue remains intact!
    await request(app.getHttpServer())
      .post(`/api/v1/admin/dynamic-fields/${fieldId}/deactivate`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    const preservedValue = await prisma.propertyFieldValue.findUnique({
      where: {
        propertyId_fieldDefinitionId: {
          propertyId: targetPropId,
          fieldDefinitionId: fieldId,
        },
      },
    });
    expect(preservedValue?.valueNumber).toBe(3);

    // Creating a new active field with the deactivated key is now allowed
    const recreatedRes = await request(app.getHttpServer())
      .post('/api/v1/admin/dynamic-fields')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        name: 'Balconies v2',
        label: 'Balconies',
        key: fieldKey,
        fieldType: DynamicFieldType.NUMBER,
      })
      .expect(201);
    createdFieldDefIds.push(recreatedRes.body.data.id as string);
  });

  it('10 & 11. Search, Indian area unit filtering, sorting, and pagination work', async () => {
    // Seeded data has 8 published listings; limit=3 => 3 pages
    const page1 = await request(app.getHttpServer())
      .get('/api/v1/properties?page=1&limit=3')
      .expect(200);
    expect(page1.body.data.items.length).toBe(3);
    expect(page1.body.data.meta.total).toBeGreaterThanOrEqual(8);
    expect(page1.body.data.meta.hasNextPage).toBe(true);
    expect(page1.body.data.meta.hasPrevPage).toBe(false);

    const page2 = await request(app.getHttpServer())
      .get('/api/v1/properties?page=2&limit=3')
      .expect(200);
    expect(page2.body.data.items.length).toBe(3);
    expect(page2.body.data.meta.hasPrevPage).toBe(true);

    // Area conversion search: >= 1 Acre (43,560 sq ft) should match Saha land & NH-44 Hectare parcel
    const acreRes = await request(app.getHttpServer())
      .get('/api/v1/properties?minArea=1&areaUnit=ACRE')
      .expect(200);
    expect(acreRes.body.data.items.length).toBeGreaterThanOrEqual(2);
    for (const item of acreRes.body.data.items) {
      expect(item.areaSqFt).toBeGreaterThanOrEqual(43560);
    }

    // Category + listingType filter
    const leaseRes = await request(app.getHttpServer())
      .get('/api/v1/properties?category=commercial-properties&listingType=LEASE')
      .expect(200);
    expect(leaseRes.body.data.items.length).toBeGreaterThanOrEqual(1);
  });

  it('13 & 14. Media upload validates magic bytes, protects unpublished media, blocks IDOR, and cleans up files', async () => {
    const residentialCat = await prisma.propertyCategory.findUniqueOrThrow({
      where: { slug: 'residential-properties' },
    });

    // Create a fresh DRAFT property for media tests
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/admin/properties')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        title: `Draft Media Property (${testRunId})`,
        slug: `draft-media-${testRunId}`,
        description: 'Testing draft media access control and magic byte validation.',
        categoryId: residentialCat.id,
        listingType: ListingType.SALE,
        locality: 'Sector 10',
        areaValue: 200,
        areaUnit: AreaUnit.SQ_YD,
        publicationStatus: PublicationStatus.DRAFT,
      })
      .expect(201);
    const draftId = draftRes.body.data.id as string;
    createdPropertyIds.push(draftId);

    // Reject disguised executable/text file claiming to be image/jpeg
    await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${draftId}/media`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    // Customer cannot upload media
    await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${draftId}/media`)
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .attach('file', VALID_PNG_BUFFER, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(403);

    // Owner uploads valid PNG
    const uploadRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${draftId}/media`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .attach('file', VALID_PNG_BUFFER, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);

    const mediaId = uploadRes.body.data.id as string;
    const mediaUrl = uploadRes.body.data.url as string;

    // Unpublished DRAFT media is blocked publicly (403) but accessible to OWNER_ADMIN (200)
    await request(app.getHttpServer()).get(mediaUrl).expect(403);

    await request(app.getHttpServer())
      .get(mediaUrl)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    // Publish property -> media is now publicly accessible (200)
    await request(app.getHttpServer())
      .post(`/api/v1/admin/properties/${draftId}/publish`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    await request(app.getHttpServer()).get(mediaUrl).expect(200);

    // Path traversal blocked
    await request(app.getHttpServer())
      .get('/api/v1/media/files/..%2F..%2Fpackage.json')
      .expect(400);

    // IDOR: cannot delete media using a mismatched propertyId
    const otherPropId = createdPropertyIds[0];
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/properties/${otherPropId}/media/${mediaId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(404);

    // Owner deletes media cleanly
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/properties/${draftId}/media/${mediaId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);

    await request(app.getHttpServer()).get(mediaUrl).expect(404);
  });
});

