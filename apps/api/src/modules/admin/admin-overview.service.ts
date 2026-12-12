import { Injectable } from '@nestjs/common';
import {
  AvailabilityStatus,
  EnquiryStatus,
  Prisma,
  PublicationStatus,
  SiteVisitStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminAuditLogsQueryDto } from './dto/admin.dto';

const SENSITIVE_KEY_RE =
  /(password|secret|token|otp|hash|pepper|privatekey|apikey|cookie)/i;

function sanitizeAuditJson(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditJson(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeAuditJson(v);
      }
    }
    return out;
  }
  return value;
}

@Injectable()
export class AdminOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getBusinessOverview() {
    const thirtyDaysAgo = new Date(Date.now() - 29 * 86400 * 1000);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
      totalProperties,
      publishedProperties,
      draftProperties,
      availableProperties,
      soldOrRentedProperties,
      totalCustomers,
      newEnquiries,
      enquiriesAwaitingResponse,
      upcomingSiteVisits,
      unreadMsgAgg,
      recentEnquiriesRows,
      availabilityGroups,
      enquiryStatusGroups,
      recentActivityRaw,
    ] = await Promise.all([
      this.prisma.property.count({ where: { deletedAt: null } }),
      this.prisma.property.count({
        where: {
          deletedAt: null,
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      }),
      this.prisma.property.count({
        where: { deletedAt: null, publicationStatus: PublicationStatus.DRAFT },
      }),
      this.prisma.property.count({
        where: {
          deletedAt: null,
          availabilityStatus: AvailabilityStatus.AVAILABLE,
        },
      }),
      this.prisma.property.count({
        where: {
          deletedAt: null,
          availabilityStatus: {
            in: [
              AvailabilityStatus.SOLD,
              AvailabilityStatus.RENTED,
              AvailabilityStatus.LEASED,
            ],
          },
        },
      }),
      this.prisma.user.count({
        where: { role: UserRole.CUSTOMER, deletedAt: null },
      }),
      this.prisma.enquiry.count({
        where: { status: EnquiryStatus.SUBMITTED },
      }),
      this.prisma.enquiry.count({
        where: {
          status: {
            in: [EnquiryStatus.SUBMITTED, EnquiryStatus.UNDER_REVIEW],
          },
          ownerResponse: null,
        },
      }),
      this.prisma.siteVisitRequest.count({
        where: {
          status: {
            in: [
              SiteVisitStatus.REQUESTED,
              SiteVisitStatus.CONFIRMED,
              SiteVisitStatus.RESCHEDULE_REQUESTED,
            ],
          },
        },
      }),
      this.prisma.conversation.aggregate({
        _sum: { unreadByAdmin: true },
      }),
      this.prisma.enquiry.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.property.groupBy({
        by: ['availabilityStatus'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.enquiry.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          actor: {
            select: { id: true, name: true, role: true },
          },
        },
      }),
    ]);

    // Build 14-day / 30-day daily enquiries series from real DB rows
    const dailyMap = new Map<string, number>();
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, 0);
    }
    for (const row of recentEnquiriesRows) {
      const key = row.createdAt.toISOString().slice(0, 10);
      if (dailyMap.has(key)) {
        dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1);
      }
    }

    const enquiriesOverTime = Array.from(dailyMap.entries()).map(
      ([date, count]) => ({
        date,
        count,
      }),
    );

    const availabilityMap = new Map(
      availabilityGroups.map((g) => [g.availabilityStatus, g._count._all]),
    );
    const propertyAvailabilityDistribution = Object.values(
      AvailabilityStatus,
    ).map((status) => ({
      status,
      count: availabilityMap.get(status) ?? 0,
    }));

    const enquiryStatusMap = new Map(
      enquiryStatusGroups.map((g) => [g.status, g._count._all]),
    );
    const enquiryStatusDistribution = Object.values(EnquiryStatus).map(
      (status) => ({
        status,
        count: enquiryStatusMap.get(status) ?? 0,
      }),
    );

    return {
      counts: {
        totalProperties,
        publishedProperties,
        draftProperties,
        availableProperties,
        soldOrRentedProperties,
        totalCustomers,
        newEnquiries,
        enquiriesAwaitingResponse,
        upcomingSiteVisits,
        unreadMessages: unreadMsgAgg._sum.unreadByAdmin ?? 0,
      },
      charts: {
        enquiriesOverTime,
        propertyAvailabilityDistribution,
        enquiryStatusDistribution,
      },
      recentActivity: recentActivityRaw.map((log) => ({
        id: log.id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        actor: log.actor,
        beforeData: sanitizeAuditJson(log.beforeData),
        afterData: sanitizeAuditJson(log.afterData),
        createdAt: log.createdAt,
      })),
    };
  }

  async listAuditLogs(query: AdminAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogWhereInput = {};

    if (query.action?.trim()) {
      where.action = query.action.trim();
    }
    if (query.entityType?.trim()) {
      where.entityType = query.entityType.trim();
    }
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { action: { contains: q, mode: 'insensitive' } },
        { entityType: { contains: q, mode: 'insensitive' } },
        { entityId: { contains: q, mode: 'insensitive' } },
        { actor: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, rows, distinctActions] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          actor: {
            select: { id: true, name: true, role: true },
          },
        },
      }),
      this.prisma.auditLog.findMany({
        distinct: ['action'],
        select: { action: true },
        orderBy: { action: 'asc' },
      }),
    ]);

    return {
      items: rows.map((log) => ({
        id: log.id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        actor: log.actor,
        beforeData: sanitizeAuditJson(log.beforeData),
        afterData: sanitizeAuditJson(log.afterData),
        ipAddress: log.ipAddress,
        createdAt: log.createdAt,
      })),
      availableActions: distinctActions.map((a) => a.action),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}

