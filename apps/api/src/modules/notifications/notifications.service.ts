import { Injectable } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { StructuredLoggerService } from '../../common/logger/structured-logger.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeBusService } from '../realtime/realtime-bus.service';

export interface EmailNotificationPayload {
  toEmail: string;
  subject: string;
  body: string;
}

export interface EmailNotificationAdapter {
  sendEmail(payload: EmailNotificationPayload): Promise<void>;
}

/**
 * Local extensible email notification stub; real SMTP/SES/Resend provider
 * can implement EmailNotificationAdapter without changing callers.
 */
@Injectable()
export class NoopEmailNotificationAdapter implements EmailNotificationAdapter {
  constructor(private readonly logger: StructuredLoggerService) {}

  async sendEmail(payload: EmailNotificationPayload): Promise<void> {
    this.logger.debug(
      {
        event: 'email_notification_deferred_local',
        subject: payload.subject,
      },
      'NoopEmailNotificationAdapter',
    );
  }
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeBus: RealtimeBusService,
  ) {}

  async getOwnerAdminId(): Promise<string | null> {
    const owner = await this.prisma.user.findFirst({
      where: { role: UserRole.OWNER_ADMIN, deletedAt: null },
      select: { id: true },
    });
    return owner?.id ?? null;
  }

  async createNotification(params: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    relatedEntityId?: string | null;
    link?: string | null;
  }) {
    // Prevent duplicate notifications for the exact same event within 10 seconds
    if (params.relatedEntityId) {
      const recentWindow = new Date(Date.now() - 10_000);
      const duplicate = await this.prisma.notification.findFirst({
        where: {
          userId: params.userId,
          type: params.type,
          relatedEntityId: params.relatedEntityId,
          title: params.title,
          createdAt: { gte: recentWindow },
        },
      });
      if (duplicate) {
        return duplicate;
      }
    }

    const notification = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        relatedEntityId: params.relatedEntityId ?? null,
        link: params.link ?? null,
        isRead: false,
      },
    });

    const unreadCount = await this.getUnreadCount(params.userId);
    this.realtimeBus.emitToUser(params.userId, 'notification:new', {
      notification,
      unreadCount,
    });

    return notification;
  }

  async notifyOwnerAdmin(params: {
    type: NotificationType;
    title: string;
    body: string;
    relatedEntityId?: string | null;
    link?: string | null;
  }) {
    const ownerId = await this.getOwnerAdminId();
    if (!ownerId) return null;
    return this.createNotification({
      userId: ownerId,
      ...params,
    });
  }

  async listForUser(
    userId: string,
    options: { unreadOnly?: boolean; page?: number; limit?: number } = {},
  ) {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(50, Math.max(1, options.limit ?? 20));
    const skip = (page - 1) * limit;

    const where = {
      userId,
      ...(options.unreadOnly ? { isRead: false } : {}),
    };

    const [total, unreadCount, items] = await Promise.all([
      this.prisma.notification.count({ where }),
      this.getUnreadCount(userId),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items,
      unreadCount,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  async markAsRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) {
      return null;
    }

    const now = new Date();
    const updated = await this.prisma.notification.update({
      where: { id: existing.id },
      data: {
        isRead: true,
        readAt: existing.readAt ?? now,
      },
    });

    const unreadCount = await this.getUnreadCount(userId);
    this.realtimeBus.emitToUser(userId, 'notification:unread-count', {
      unreadCount,
    });

    return { notification: updated, unreadCount };
  }

  async markAllAsRead(userId: string) {
    const now = new Date();
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: now },
    });

    this.realtimeBus.emitToUser(userId, 'notification:unread-count', {
      unreadCount: 0,
    });

    return { updatedCount: result.count, unreadCount: 0 };
  }
}

