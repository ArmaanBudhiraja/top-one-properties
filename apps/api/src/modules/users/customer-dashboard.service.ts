import { Injectable, NotFoundException } from '@nestjs/common';
import {
  EnquiryStatus,
  PublicationStatus,
  SiteVisitStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EnquiriesService } from '../enquiries/enquiries.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  PROPERTY_INCLUDE,
  PropertiesService,
} from '../properties/properties.service';
import { SiteVisitsService } from '../site-visits/site-visits.service';

const MAX_RECENTLY_VIEWED = 20;
const VIEW_DEDUPE_WINDOW_MS = 60 * 1000;

@Injectable()
export class CustomerDashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly propertiesService: PropertiesService,
    private readonly enquiriesService: EnquiriesService,
    private readonly siteVisitsService: SiteVisitsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getOverview(userId: string, role: UserRole) {
    const [
      activeEnquiries,
      totalEnquiries,
      upcomingSiteVisits,
      unreadMsgAgg,
      unreadNotifications,
      savedProperties,
      recentlyViewedCount,
      recentEnquiriesRes,
      recentVisitsRes,
      recentlyViewedItems,
    ] = await Promise.all([
      this.prisma.enquiry.count({
        where: {
          customerId: userId,
          status: { notIn: [EnquiryStatus.CLOSED, EnquiryStatus.CANCELLED] },
        },
      }),
      this.prisma.enquiry.count({
        where: { customerId: userId },
      }),
      this.prisma.siteVisitRequest.count({
        where: {
          customerId: userId,
          status: {
            in: [
              SiteVisitStatus.REQUESTED,
              SiteVisitStatus.CONFIRMED,
              SiteVisitStatus.RESCHEDULE_REQUESTED,
            ],
          },
        },
      }),
      role === UserRole.OWNER_ADMIN
        ? this.prisma.conversation.aggregate({
            _sum: { unreadByAdmin: true },
          })
        : this.prisma.conversation.aggregate({
            where: { customerId: userId },
            _sum: { unreadByCustomer: true },
          }),
      this.notificationsService.getUnreadCount(userId),
      this.prisma.savedProperty.count({ where: { userId } }),
      this.prisma.recentlyViewedProperty.count({ where: { userId } }),
      this.enquiriesService.listCustomerEnquiries(userId, { page: 1, limit: 3 }),
      this.siteVisitsService.listCustomerVisits(userId, { page: 1, limit: 8 }),
      this.listRecentlyViewed(userId, 4),
    ]);

    const unreadMessages =
      role === UserRole.OWNER_ADMIN
        ? (unreadMsgAgg._sum as { unreadByAdmin?: number | null }).unreadByAdmin ?? 0
        : (unreadMsgAgg._sum as { unreadByCustomer?: number | null })
            .unreadByCustomer ?? 0;

    const upcomingVisits = recentVisitsRes.items
      .filter(
        (v) =>
          v.status === SiteVisitStatus.REQUESTED ||
          v.status === SiteVisitStatus.CONFIRMED ||
          v.status === SiteVisitStatus.RESCHEDULE_REQUESTED,
      )
      .slice(0, 3);

    return {
      counts: {
        activeEnquiries,
        totalEnquiries,
        upcomingSiteVisits,
        unreadMessages,
        unreadNotifications,
        savedProperties,
        recentlyViewed: recentlyViewedCount,
      },
      recentEnquiries: recentEnquiriesRes.items,
      upcomingVisits,
      recentlyViewed: recentlyViewedItems,
    };
  }

  async listSavedPropertyIds(userId: string): Promise<{ propertyIds: string[] }> {
    const rows = await this.prisma.savedProperty.findMany({
      where: { userId },
      select: { propertyId: true },
      orderBy: { createdAt: 'desc' },
    });
    return { propertyIds: rows.map((r) => r.propertyId) };
  }

  async listSavedProperties(userId: string) {
    const rows = await this.prisma.savedProperty.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        property: {
          include: PROPERTY_INCLUDE,
        },
      },
    });

    return rows.map((row) => ({
      propertyId: row.propertyId,
      savedAt: row.createdAt,
      ...this.serializeEntryProperty(row.property),
    }));
  }

  async saveProperty(userId: string, propertyId: string) {
    const property = await this.prisma.property.findFirst({
      where: {
        id: propertyId,
        publicationStatus: PublicationStatus.PUBLISHED,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!property) {
      throw new NotFoundException('Published property not found.');
    }

    await this.prisma.savedProperty.upsert({
      where: {
        userId_propertyId: { userId, propertyId },
      },
      update: {},
      create: { userId, propertyId },
    });

    return { saved: true, propertyId };
  }

  async unsaveProperty(userId: string, propertyId: string) {
    await this.prisma.savedProperty.deleteMany({
      where: { userId, propertyId },
    });

    return { saved: false, propertyId };
  }

  async listRecentlyViewed(userId: string, limit = MAX_RECENTLY_VIEWED) {
    const take = Math.min(Math.max(limit, 1), MAX_RECENTLY_VIEWED);
    const rows = await this.prisma.recentlyViewedProperty.findMany({
      where: { userId },
      orderBy: { viewedAt: 'desc' },
      take,
      include: {
        property: {
          include: PROPERTY_INCLUDE,
        },
      },
    });

    return rows.map((row) => ({
      propertyId: row.propertyId,
      viewedAt: row.viewedAt,
      ...this.serializeEntryProperty(row.property),
    }));
  }

  async recordRecentlyViewed(userId: string, propertyId: string) {
    const property = await this.prisma.property.findFirst({
      where: {
        id: propertyId,
        publicationStatus: PublicationStatus.PUBLISHED,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!property) {
      return { recorded: false };
    }

    const existing = await this.prisma.recentlyViewedProperty.findUnique({
      where: {
        userId_propertyId: { userId, propertyId },
      },
      select: { viewedAt: true },
    });

    const now = new Date();
    if (
      existing &&
      now.getTime() - existing.viewedAt.getTime() < VIEW_DEDUPE_WINDOW_MS
    ) {
      return { recorded: true, deduplicated: true };
    }

    await this.prisma.recentlyViewedProperty.upsert({
      where: {
        userId_propertyId: { userId, propertyId },
      },
      update: { viewedAt: now },
      create: { userId, propertyId, viewedAt: now },
    });

    // Keep history bounded to MAX_RECENTLY_VIEWED per customer
    const overflow = await this.prisma.recentlyViewedProperty.findMany({
      where: { userId },
      orderBy: { viewedAt: 'desc' },
      skip: MAX_RECENTLY_VIEWED,
      select: { propertyId: true },
    });

    if (overflow.length > 0) {
      await this.prisma.recentlyViewedProperty.deleteMany({
        where: {
          userId,
          propertyId: { in: overflow.map((o) => o.propertyId) },
        },
      });
    }

    return { recorded: true, deduplicated: false };
  }

  async clearRecentlyViewed(userId: string) {
    const res = await this.prisma.recentlyViewedProperty.deleteMany({
      where: { userId },
    });
    return { clearedCount: res.count };
  }

  async removeRecentlyViewed(userId: string, propertyId: string) {
    await this.prisma.recentlyViewedProperty.deleteMany({
      where: { userId, propertyId },
    });
    return { removed: true, propertyId };
  }

  private serializeEntryProperty(
    property: Parameters<PropertiesService['serializePublicProperty']>[0] & {
      deletedAt: Date | null;
    },
  ) {
    if (
      property.deletedAt !== null ||
      property.publicationStatus !== PublicationStatus.PUBLISHED
    ) {
      return {
        isAvailable: false,
        unavailableReason: property.deletedAt
          ? 'REMOVED'
          : property.publicationStatus === PublicationStatus.ARCHIVED
            ? 'ARCHIVED'
            : 'UNPUBLISHED',
        fallbackTitle: property.title,
        propertyCode: property.propertyCode,
        slug: property.slug,
        property: null,
      };
    }

    return {
      isAvailable: true,
      unavailableReason: null,
      fallbackTitle: property.title,
      propertyCode: property.propertyCode,
      slug: property.slug,
      property: this.propertiesService.serializePublicProperty(property),
    };
  }
}

