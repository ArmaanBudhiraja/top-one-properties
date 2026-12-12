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
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LocalDevOtpDeliveryAdapter } from '../src/modules/otp/otp-delivery.adapter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 5 Enquiries, Site Visits, Messaging & Notifications (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let otpAdapter: LocalDevOtpDeliveryAdapter;
  let baseUrl = '';

  const testRunId = Date.now().toString().slice(-6);
  const suiteStartedAt = new Date();
  const custAEmail = `e2e.comm.a.${testRunId}@example.com`;
  const custAPhone = `94${testRunId}21`.slice(0, 10);
  const custBEmail = `e2e.comm.b.${testRunId}@example.com`;
  const custBPhone = `93${testRunId}22`.slice(0, 10);

  let ownerToken = '';
  let custAToken = '';
  let custAId = '';
  let custBToken = '';
  let custBId = '';
  let publishedPropertyId = '';

  const createdEnquiryIds: string[] = [];
  const createdVisitIds: string[] = [];
  const createdConversationIds: string[] = [];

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

  function connectSocket(token?: string): Promise<Socket> {
    return new Promise((resolve) => {
      const socket = io(`${baseUrl}/messaging`, {
        transports: ['websocket'],
        auth: token ? { token } : undefined,
        reconnection: false,
      });
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', () => resolve(socket));
      socket.on('disconnect', () => resolve(socket));
    });
  }

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.WS_MESSAGE_RATE_LIMIT = '8';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    const addr = app.getHttpServer().address();
    const port = typeof addr === 'object' && addr ? addr.port : 4001;
    baseUrl = `http://127.0.0.1:${port}`;

    prisma = app.get(PrismaService);
    otpAdapter = app.get(LocalDevOtpDeliveryAdapter);

    // Authenticate Owner Admin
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
      'Comm Customer A',
      custAEmail,
      custAPhone,
      'CommPassA@2026!',
    );
    custAId = a.userId;
    custAToken = a.accessToken;

    const b = await registerAndVerifyCustomer(
      'Comm Customer B',
      custBEmail,
      custBPhone,
      'CommPassB@2026!',
    );
    custBId = b.userId;
    custBToken = b.accessToken;

    const pubProp = await prisma.property.findFirstOrThrow({
      where: { publicationStatus: PublicationStatus.PUBLISHED, deletedAt: null },
      select: { id: true },
    });
    publishedPropertyId = pubProp.id;
  });

  afterAll(async () => {
    if (createdConversationIds.length > 0) {
      await prisma.conversation.deleteMany({
        where: { id: { in: createdConversationIds } },
      });
    }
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
    await prisma.notification.deleteMany({
      where: { userId: { in: [custAId, custBId] } },
    });
    const ownerEmail = process.env.OWNER_SEED_EMAIL?.toLowerCase();
    await prisma.otpVerification.deleteMany({
      where: {
        OR: [
          {
            identifier: {
              in: [custAEmail, `+91${custAPhone}`, custBEmail, `+91${custBPhone}`],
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
          in: [custAEmail, `+91${custAPhone}`, custBEmail, `+91${custBPhone}`],
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: { in: [custAId, custBId] },
        role: UserRole.CUSTOMER,
      },
    });
    await app.close();
  });

  it('1. Rejects unauthenticated access to REST and Socket.IO endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/enquiries').expect(401);
    await request(app.getHttpServer()).get('/api/v1/site-visits').expect(401);
    await request(app.getHttpServer()).get('/api/v1/conversations').expect(401);
    await request(app.getHttpServer()).get('/api/v1/notifications').expect(401);

    const unauthSocket = io(`${baseUrl}/messaging`, {
      transports: ['websocket'],
      reconnection: false,
    });
    const disconnected = await new Promise<boolean>((resolve) => {
      unauthSocket.on('auth:error', () => resolve(true));
      unauthSocket.on('disconnect', () => resolve(true));
      setTimeout(() => resolve(false), 3000);
    });
    unauthSocket.close();
    expect(disconnected).toBe(true);
  });

  it('2, 3, 4, 5. Customer enquiries, IDOR isolation, owner status/notes, and private notes hidden from customers', async () => {
    // Customer A creates property enquiry
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/enquiries')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropertyId,
        subject: `Sector 7 Kothi Enquiry ${testRunId}`,
        message: 'Could you please confirm registry status and best final price?',
        preferredContactMethod: PreferredContactMethod.WHATSAPP,
      })
      .expect(201);

    const enqId = createRes.body.data.id as string;
    createdEnquiryIds.push(enqId);
    expect(createRes.body.data.status).toBe(EnquiryStatus.SUBMITTED);
    expect(createRes.body.data.internalNotes).toBeUndefined();

    // Duplicate accidental submission within 2 min prevented
    await request(app.getHttpServer())
      .post('/api/v1/enquiries')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropertyId,
        subject: `Sector 7 Kothi Enquiry ${testRunId}`,
        message: 'Could you please confirm registry status and best final price?',
        preferredContactMethod: PreferredContactMethod.WHATSAPP,
      })
      .expect(409);

    // Customer B cannot view or cancel Customer A's enquiry (IDOR)
    await request(app.getHttpServer())
      .get(`/api/v1/enquiries/${enqId}`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/enquiries/${enqId}/cancel`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(404);

    const bList = await request(app.getHttpServer())
      .get('/api/v1/enquiries')
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(200);
    expect(bList.body.data.items.map((e: { id: string }) => e.id)).not.toContain(
      enqId,
    );

    // Customer cannot access owner enquiry management endpoints
    await request(app.getHttpServer())
      .get('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(403);

    // Owner updates status, public response, and private internalNotes
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/enquiries/${enqId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: EnquiryStatus.UNDER_REVIEW,
        ownerResponse: 'Reviewing registry papers and owner availability today.',
      })
      .expect(200);

    const noteRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/enquiries/${enqId}/notes`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        internalNotes: 'CONFIDENTIAL OWNER NOTE: Seller minimum is 2.35 Cr.',
      })
      .expect(200);
    expect(noteRes.body.data.internalNotes).toContain('CONFIDENTIAL OWNER NOTE');

    // Customer views updated enquiry: sees ownerResponse, NEVER internalNotes
    const custView = await request(app.getHttpServer())
      .get(`/api/v1/enquiries/${enqId}`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);

    expect(custView.body.data.status).toBe(EnquiryStatus.UNDER_REVIEW);
    expect(custView.body.data.ownerResponse).toContain('Reviewing registry papers');
    expect(custView.body.data.internalNotes).toBeUndefined();
    expect(JSON.stringify(custView.body)).not.toContain('CONFIDENTIAL OWNER NOTE');
  });

  it('6 & 7. Site visit scheduling rejects past dates, enforces REQUESTED initial state, prevents conflicts, and handles lifecycle', async () => {
    const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    await request(app.getHttpServer())
      .post('/api/v1/site-visits')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropertyId,
        preferredDate: pastIso,
        preferredTimeSlot: '10:00 AM - 11:30 AM',
      })
      .expect(400);

    const future1 = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const visitARes = await request(app.getHttpServer())
      .post('/api/v1/site-visits')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropertyId,
        enquiryId: createdEnquiryIds[0],
        preferredDate: future1,
        preferredTimeSlot: '11:30 AM - 01:00 PM',
        customerMessage: 'Visiting with family.',
      })
      .expect(201);
    const visitAId = visitARes.body.data.id as string;
    createdVisitIds.push(visitAId);
    expect(visitARes.body.data.status).toBe(SiteVisitStatus.REQUESTED);

    // Second request by Customer B around same time
    const visitBRes = await request(app.getHttpServer())
      .post('/api/v1/site-visits')
      .set('Authorization', `Bearer ${custBToken}`)
      .send({
        propertyId: publishedPropertyId,
        preferredDate: future1,
        preferredTimeSlot: '11:30 AM - 01:00 PM',
      })
      .expect(201);
    const visitBId = visitBRes.body.data.id as string;
    createdVisitIds.push(visitBId);

    // Owner confirms visitA
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/site-visits/${visitAId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: SiteVisitStatus.CONFIRMED,
        scheduledAt: future1,
        ownerResponse: 'Confirmed at 11:30 AM IST.',
      })
      .expect(200);

    // Confirming visitB at conflicting timestamp (+-30 min) must fail with 409
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/site-visits/${visitBId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: SiteVisitStatus.CONFIRMED,
        scheduledAt: future1,
      })
      .expect(409);

    // IDOR: Customer B cannot view or cancel Customer A's visit
    await request(app.getHttpServer())
      .get(`/api/v1/site-visits/${visitAId}`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(404);

    // Customer B cancels their own visit
    const cancelRes = await request(app.getHttpServer())
      .post(`/api/v1/site-visits/${visitBId}/cancel`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(200);
    expect(cancelRes.body.data.status).toBe(SiteVisitStatus.CANCELLED);
  });

  it('8-12. Real-time Socket.IO messaging, IDOR isolation, anti-impersonation, read receipts & rate limiting', async () => {
    // Customer A cannot initiate a conversation on behalf of Customer B
    await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ customerId: custBId, propertyId: publishedPropertyId })
      .expect(403);

    // Customer A creates conversation linked to property & enquiry
    const convRes = await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        propertyId: publishedPropertyId,
        enquiryId: createdEnquiryIds[0],
      })
      .expect(201);
    const convId = convRes.body.data.id as string;
    createdConversationIds.push(convId);

    // IDOR: Customer B cannot view messages or send into Customer A's conversation
    await request(app.getHttpServer())
      .get(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${custBToken}`)
      .send({ body: 'Trying to snoop' })
      .expect(404);

    // Anti-impersonation: REST DTO forbids client-supplied senderId
    await request(app.getHttpServer())
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ body: 'Hello', senderId: 'spoofed-owner-id' })
      .expect(400);

    // Connect Customer A, Customer B, and Owner over real Socket.IO
    const [sockA, sockB, sockOwner] = await Promise.all([
      connectSocket(custAToken),
      connectSocket(custBToken),
      connectSocket(ownerToken),
    ]);

    expect(sockA.connected).toBe(true);
    expect(sockB.connected).toBe(true);
    expect(sockOwner.connected).toBe(true);

    // Customer B cannot join Customer A's conversation room via Socket.IO
    const joinBResult = await new Promise<{ ok: boolean; error?: string }>(
      (resolve) => {
        sockB.emit(
          'conversation:join',
          { conversationId: convId },
          (ack: { ok: boolean; error?: string }) => resolve(ack),
        );
      },
    );
    expect(joinBResult.ok).toBe(false);

    // Customer A and Owner join the conversation
    const joinAResult = await new Promise<{ ok: boolean }>((resolve) => {
      sockA.emit('conversation:join', { conversationId: convId }, resolve);
    });
    const joinOwnerResult = await new Promise<{ ok: boolean }>((resolve) => {
      sockOwner.emit('conversation:join', { conversationId: convId }, resolve);
    });
    expect(joinAResult.ok).toBe(true);
    expect(joinOwnerResult.ok).toBe(true);

    // Customer A sends real-time message -> Owner receives it in real time
    const ownerReceivedPromise = new Promise<{
      conversationId: string;
      message: { body: string; senderId: string };
    }>((resolve) => {
      sockOwner.once('message:new', resolve);
    });

    const sendAck = await new Promise<{
      ok: boolean;
      message?: { id: string; senderId: string };
    }>((resolve) => {
      sockA.emit(
        'message:send',
        {
          conversationId: convId,
          body: 'Hi Deepak ji, looking forward to our site visit!',
          senderId: 'fake-owner-attempt',
        },
        resolve,
      );
    });
    expect(sendAck.ok).toBe(true);
    // Server always forces senderId to authenticated Customer A
    expect(sendAck.message?.senderId).toBe(custAId);

    const deliveredToOwner = await ownerReceivedPromise;
    expect(deliveredToOwner.conversationId).toBe(convId);
    expect(deliveredToOwner.message.body).toContain('looking forward');
    expect(deliveredToOwner.message.senderId).toBe(custAId);

    // Owner marks conversation read -> Customer A receives read receipt event
    const readReceiptPromise = new Promise<{
      conversationId: string;
      readByUserId: string;
    }>((resolve) => {
      sockA.once('conversation:read', resolve);
    });

    const readAck = await new Promise<{ ok: boolean; markedCount: number }>(
      (resolve) => {
        sockOwner.emit('message:read', { conversationId: convId }, resolve);
      },
    );
    expect(readAck.ok).toBe(true);
    expect(readAck.markedCount).toBeGreaterThanOrEqual(1);

    const readEvent = await readReceiptPromise;
    expect(readEvent.conversationId).toBe(convId);

    // Verify readAt persisted in DB
    const msgsRes = await request(app.getHttpServer())
      .get(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(msgsRes.body.data.items[0].readAt).toBeTruthy();

    // WebSocket message validation & rate-limit test (limit set to 8/min in beforeAll)
    const emptyAck = await new Promise<{ ok: boolean }>((resolve) => {
      sockA.emit('message:send', { conversationId: convId, body: '   ' }, resolve);
    });
    expect(emptyAck.ok).toBe(false);

    let rateLimited = false;
    for (let i = 0; i < 10; i += 1) {
      const ack = await new Promise<{ ok: boolean; error?: string }>(
        (resolve) => {
          sockA.emit(
            'message:send',
            { conversationId: convId, body: `Burst check ${i}` },
            resolve,
          );
        },
      );
      if (!ack.ok && ack.error?.toLowerCase().includes('rate limit')) {
        rateLimited = true;
        break;
      }
    }
    expect(rateLimited).toBe(true);

    sockA.close();
    sockB.close();
    sockOwner.close();
  });

  it('13 & 14. Notifications enforce ownership and support unread count & read/mark-all-read', async () => {
    const notifRes = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);

    expect(notifRes.body.data.items.length).toBeGreaterThanOrEqual(2);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(2);

    const firstNotifId = notifRes.body.data.items[0].id as string;

    // IDOR: Customer B cannot mark Customer A's notification as read
    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${custBToken}`)
      .expect(404);

    // Customer A marks one notification read
    const markOneRes = await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(markOneRes.body.data.notification.isRead).toBe(true);

    // Customer A marks all remaining notifications read
    await request(app.getHttpServer())
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);

    const unreadAfter = await request(app.getHttpServer())
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${custAToken}`)
      .expect(200);
    expect(unreadAfter.body.data.unreadCount).toBe(0);
  });
});
