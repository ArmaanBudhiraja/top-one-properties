import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConversationStatus,
  MessageType,
  NotificationType,
  PublicationStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import { CreateConversationDto, MessagesQueryDto } from './dto/messaging.dto';

const CONVERSATION_INCLUDE = {
  customer: {
    select: { id: true, name: true, email: true, phone: true },
  },
  property: {
    select: {
      id: true,
      propertyCode: true,
      slug: true,
      title: true,
      locality: true,
      city: true,
    },
  },
  enquiry: {
    select: {
      id: true,
      enquiryCode: true,
      subject: true,
      status: true,
    },
  },
  messages: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    include: {
      sender: { select: { id: true, name: true, role: true } },
    },
  },
};

@Injectable()
export class MessagingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
    private readonly realtimeBus: RealtimeBusService,
  ) {}

  async getOrCreateConversation(
    actor: { userId: string; role: UserRole },
    dto: CreateConversationDto,
  ) {
    let targetCustomerId = actor.userId;

    if (dto.customerId) {
      if (actor.role !== UserRole.OWNER_ADMIN && dto.customerId !== actor.userId) {
        throw new ForbiddenException(
          'Customers cannot start conversations for other users.',
        );
      }
      targetCustomerId = dto.customerId;
    } else if (actor.role === UserRole.OWNER_ADMIN && !dto.enquiryId) {
      throw new BadRequestException(
        'Owner must specify customerId or enquiryId to start a conversation.',
      );
    }

    let resolvedPropertyId = dto.propertyId ?? null;

    if (dto.enquiryId) {
      const enquiry = await this.prisma.enquiry.findUnique({
        where: { id: dto.enquiryId },
        select: { id: true, customerId: true, propertyId: true },
      });
      if (!enquiry) {
        throw new NotFoundException('Enquiry not found.');
      }
      if (
        actor.role !== UserRole.OWNER_ADMIN &&
        enquiry.customerId !== actor.userId
      ) {
        throw new NotFoundException('Enquiry not found.');
      }
      targetCustomerId = enquiry.customerId;
      resolvedPropertyId = resolvedPropertyId ?? enquiry.propertyId;
    }

    if (resolvedPropertyId) {
      const prop = await this.prisma.property.findFirst({
        where: {
          id: resolvedPropertyId,
          publicationStatus: PublicationStatus.PUBLISHED,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!prop) {
        throw new NotFoundException('Published property not found.');
      }
    }

    if (dto.enquiryId) {
      const existingByEnquiry = await this.prisma.conversation.findUnique({
        where: { enquiryId: dto.enquiryId },
        include: CONVERSATION_INCLUDE,
      });
      if (existingByEnquiry) return existingByEnquiry;
    }

    const existing = await this.prisma.conversation.findFirst({
      where: {
        customerId: targetCustomerId,
        propertyId: resolvedPropertyId,
        enquiryId: dto.enquiryId ?? null,
        status: ConversationStatus.OPEN,
      },
      include: CONVERSATION_INCLUDE,
    });

    if (existing) return existing;

    return this.prisma.conversation.create({
      data: {
        customerId: targetCustomerId,
        propertyId: resolvedPropertyId,
        enquiryId: dto.enquiryId ?? null,
        status: ConversationStatus.OPEN,
      },
      include: CONVERSATION_INCLUDE,
    });
  }

  async listConversations(actor: { userId: string; role: UserRole }) {
    return this.prisma.conversation.findMany({
      where:
        actor.role === UserRole.OWNER_ADMIN
          ? {}
          : { customerId: actor.userId },
      include: CONVERSATION_INCLUDE,
      orderBy: { lastMessageAt: 'desc' },
    });
  }

  async verifyMembership(
    conversationId: string,
    actor: { userId: string; role: UserRole },
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        customer: { select: { id: true, name: true } },
        property: { select: { id: true, title: true } },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    if (
      actor.role !== UserRole.OWNER_ADMIN &&
      conversation.customerId !== actor.userId
    ) {
      throw new NotFoundException('Conversation not found.');
    }

    return conversation;
  }

  async listMessages(
    conversationId: string,
    actor: { userId: string; role: UserRole },
    query: MessagesQueryDto,
  ) {
    await this.verifyMembership(conversationId, actor);

    const page = query.page ?? 1;
    const limit = query.limit ?? 30;
    const skip = (page - 1) * limit;

    const [total, rows] = await Promise.all([
      this.prisma.message.count({ where: { conversationId } }),
      this.prisma.message.findMany({
        where: { conversationId },
        include: {
          sender: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      // Return chronological order for UI display
      items: [...rows].reverse(),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async sendMessage(params: {
    conversationId: string;
    actor: { userId: string; role: UserRole; name: string };
    body: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }) {
    const trimmed = params.body?.trim();
    if (!trimmed || trimmed.length > 2000) {
      throw new BadRequestException(
        'Message body must be between 1 and 2000 characters.',
      );
    }

    const conversation = await this.verifyMembership(
      params.conversationId,
      params.actor,
    );

    if (conversation.status === ConversationStatus.CLOSED) {
      throw new BadRequestException('This conversation is closed.');
    }

    const isOwnerSender = params.actor.role === UserRole.OWNER_ADMIN;
    const now = new Date();

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderId: params.actor.userId,
          messageType: MessageType.TEXT,
          body: trimmed,
        },
        include: {
          sender: { select: { id: true, name: true, role: true } },
        },
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: now,
          ...(isOwnerSender
            ? { unreadByCustomer: { increment: 1 } }
            : { unreadByAdmin: { increment: 1 } }),
        },
      });

      return created;
    });

    const recipientId = isOwnerSender
      ? conversation.customerId
      : await this.notificationsService.getOwnerAdminId();

    this.realtimeBus.emitToConversation(conversation.id, 'message:new', {
      conversationId: conversation.id,
      message,
    });

    if (recipientId) {
      this.realtimeBus.emitToUser(recipientId, 'message:new', {
        conversationId: conversation.id,
        message,
      });

      await this.notificationsService.createNotification({
        userId: recipientId,
        type: NotificationType.NEW_MESSAGE,
        title: `New Message from ${params.actor.name}`,
        body: trimmed.slice(0, 140),
        relatedEntityId: conversation.id,
        link: isOwnerSender ? '/dashboard/messages' : '/admin/enquiries',
      });
    }

    await this.auditService.recordEvent({
      actorId: params.actor.userId,
      action: 'MESSAGE_SENT',
      entityType: 'Conversation',
      entityId: conversation.id,
      afterData: { messageId: message.id },
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    });

    return message;
  }

  async markAsRead(
    conversationId: string,
    actor: { userId: string; role: UserRole },
  ) {
    const conversation = await this.verifyMembership(conversationId, actor);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedMsgs = await tx.message.updateMany({
        where: {
          conversationId: conversation.id,
          senderId: { not: actor.userId },
          readAt: null,
        },
        data: { readAt: now },
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data:
          actor.role === UserRole.OWNER_ADMIN
            ? { unreadByAdmin: 0 }
            : { unreadByCustomer: 0 },
      });

      return updatedMsgs.count;
    });

    const payload = {
      conversationId: conversation.id,
      readByUserId: actor.userId,
      readAt: now.toISOString(),
      markedCount: result,
    };

    this.realtimeBus.emitToConversation(
      conversation.id,
      'conversation:read',
      payload,
    );

    const otherId =
      actor.role === UserRole.OWNER_ADMIN
        ? conversation.customerId
        : await this.notificationsService.getOwnerAdminId();
    if (otherId) {
      this.realtimeBus.emitToUser(otherId, 'conversation:read', payload);
    }

    return payload;
  }
}

