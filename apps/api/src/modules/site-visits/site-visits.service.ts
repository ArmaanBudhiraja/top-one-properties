import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnquiryStatus,
  NotificationType,
  Prisma,
  PublicationStatus,
  SiteVisitStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AdminUpdateSiteVisitDto,
  CreateSiteVisitDto,
  RescheduleSiteVisitDto,
  SiteVisitQueryDto,
} from './dto/site-visit.dto';

const VISIT_INCLUDE = {
  property: {
    select: {
      id: true,
      propertyCode: true,
      slug: true,
      title: true,
      locality: true,
      city: true,
      approximateAreaLabel: true,
      showExactLocation: true,
    },
  },
  customer: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
  enquiry: {
    select: {
      id: true,
      enquiryCode: true,
      status: true,
    },
  },
};

function formatIstDateTime(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

@Injectable()
export class SiteVisitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async requestVisit(
    customerId: string,
    dto: CreateSiteVisitDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const preferredDate = new Date(dto.preferredDate);
    if (Number.isNaN(preferredDate.getTime()) || preferredDate <= new Date()) {
      throw new BadRequestException(
        'Preferred site visit date must be in the future.',
      );
    }

    const property = await this.prisma.property.findFirst({
      where: {
        id: dto.propertyId,
        publicationStatus: PublicationStatus.PUBLISHED,
        deletedAt: null,
      },
      select: { id: true, title: true },
    });

    if (!property) {
      throw new NotFoundException('Published property not found.');
    }

    if (dto.enquiryId) {
      const enquiry = await this.prisma.enquiry.findFirst({
        where: { id: dto.enquiryId, customerId },
        select: { id: true },
      });
      if (!enquiry) {
        throw new NotFoundException('Referenced enquiry not found.');
      }
    }

    const customer = await this.prisma.user.findUniqueOrThrow({
      where: { id: customerId },
      select: { name: true },
    });

    const visitCode = `VIS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const created = await this.prisma.siteVisitRequest.create({
      data: {
        visitCode,
        customerId,
        propertyId: property.id,
        enquiryId: dto.enquiryId ?? null,
        preferredDate,
        preferredTimeSlot: dto.preferredTimeSlot.trim(),
        customerMessage: dto.customerMessage?.trim() || null,
        status: SiteVisitStatus.REQUESTED,
      },
      include: VISIT_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: customerId,
      action: 'SITE_VISIT_REQUESTED',
      entityType: 'SiteVisitRequest',
      entityId: created.id,
      afterData: {
        visitCode: created.visitCode,
        propertyId: property.id,
        preferredDate: preferredDate.toISOString(),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notificationsService.notifyOwnerAdmin({
      type: NotificationType.SITE_VISIT_REQUESTED,
      title: `Site Visit Request (${created.visitCode})`,
      body: `${customer.name} requested a visit to ${property.title} on ${formatIstDateTime(preferredDate)} IST (${created.preferredTimeSlot}).`,
      relatedEntityId: created.id,
      link: `/admin/site-visits/${created.id}`,
    });

    return created;
  }

  async listCustomerVisits(customerId: string, query: SiteVisitQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.SiteVisitRequestWhereInput = {
      customerId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.propertyId ? { propertyId: query.propertyId } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.siteVisitRequest.count({ where }),
      this.prisma.siteVisitRequest.findMany({
        where,
        include: VISIT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getCustomerVisit(customerId: string, visitId: string) {
    const visit = await this.prisma.siteVisitRequest.findFirst({
      where: { id: visitId, customerId },
      include: VISIT_INCLUDE,
    });
    if (!visit) {
      throw new NotFoundException('Site visit request not found.');
    }
    return visit;
  }

  async cancelCustomerVisit(
    customerId: string,
    visitId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.siteVisitRequest.findFirst({
      where: { id: visitId, customerId },
      include: { property: { select: { title: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Site visit request not found.');
    }

    if (
      existing.status === SiteVisitStatus.COMPLETED ||
      existing.status === SiteVisitStatus.CANCELLED
    ) {
      throw new BadRequestException(
        `Visit cannot be cancelled when status is ${existing.status}.`,
      );
    }

    const updated = await this.prisma.siteVisitRequest.update({
      where: { id: existing.id },
      data: { status: SiteVisitStatus.CANCELLED },
      include: VISIT_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: customerId,
      action: 'SITE_VISIT_CANCELLED_BY_CUSTOMER',
      entityType: 'SiteVisitRequest',
      entityId: existing.id,
      beforeData: { status: existing.status },
      afterData: { status: SiteVisitStatus.CANCELLED },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notificationsService.notifyOwnerAdmin({
      type: NotificationType.SITE_VISIT_CANCELLED,
      title: `Site Visit Cancelled (${updated.visitCode})`,
      body: `${updated.customer.name} cancelled the visit request for ${existing.property.title}.`,
      relatedEntityId: updated.id,
      link: `/admin/site-visits/${updated.id}`,
    });

    return updated;
  }

  async requestReschedule(
    customerId: string,
    visitId: string,
    dto: RescheduleSiteVisitDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const preferredDate = new Date(dto.preferredDate);
    if (Number.isNaN(preferredDate.getTime()) || preferredDate <= new Date()) {
      throw new BadRequestException(
        'Rescheduled visit date must be in the future.',
      );
    }

    const existing = await this.prisma.siteVisitRequest.findFirst({
      where: { id: visitId, customerId },
      include: { property: { select: { title: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Site visit request not found.');
    }

    if (
      existing.status === SiteVisitStatus.COMPLETED ||
      existing.status === SiteVisitStatus.CANCELLED
    ) {
      throw new BadRequestException(
        `Visit cannot be rescheduled when status is ${existing.status}.`,
      );
    }

    const updated = await this.prisma.siteVisitRequest.update({
      where: { id: existing.id },
      data: {
        preferredDate,
        preferredTimeSlot: dto.preferredTimeSlot.trim(),
        ...(dto.customerMessage !== undefined
          ? { customerMessage: dto.customerMessage.trim() || null }
          : {}),
        status: SiteVisitStatus.RESCHEDULE_REQUESTED,
      },
      include: VISIT_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: customerId,
      action: 'SITE_VISIT_RESCHEDULE_REQUESTED',
      entityType: 'SiteVisitRequest',
      entityId: existing.id,
      beforeData: { status: existing.status },
      afterData: {
        status: SiteVisitStatus.RESCHEDULE_REQUESTED,
        preferredDate: preferredDate.toISOString(),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notificationsService.notifyOwnerAdmin({
      type: NotificationType.SITE_VISIT_RESCHEDULED,
      title: `Visit Reschedule Requested (${updated.visitCode})`,
      body: `${updated.customer.name} requested to reschedule ${existing.property.title} to ${formatIstDateTime(preferredDate)} IST.`,
      relatedEntityId: updated.id,
      link: `/admin/site-visits/${updated.id}`,
    });

    return updated;
  }

  async listAdminVisits(query: SiteVisitQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.SiteVisitRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.propertyId ? { propertyId: query.propertyId } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.siteVisitRequest.count({ where }),
      this.prisma.siteVisitRequest.findMany({
        where,
        include: VISIT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async adminUpdateVisit(
    visitId: string,
    dto: AdminUpdateSiteVisitDto,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.siteVisitRequest.findUnique({
      where: { id: visitId },
      include: { property: { select: { title: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Site visit request not found.');
    }

    if (dto.status === SiteVisitStatus.REQUESTED) {
      throw new BadRequestException(
        'Owner transition must be CONFIRMED, RESCHEDULE_REQUESTED, COMPLETED, or CANCELLED.',
      );
    }

    let scheduledAt: Date | null = existing.scheduledAt;
    if (dto.scheduledAt) {
      scheduledAt = new Date(dto.scheduledAt);
      if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
        throw new BadRequestException(
          'Scheduled appointment date/time must be in the future.',
        );
      }
    } else if (dto.status === SiteVisitStatus.CONFIRMED && !scheduledAt) {
      scheduledAt = existing.preferredDate;
    }

    // Prevent double-booking confirmed appointments within +-30 minutes
    if (dto.status === SiteVisitStatus.CONFIRMED && scheduledAt) {
      const windowStart = new Date(scheduledAt.getTime() - 30 * 60 * 1000);
      const windowEnd = new Date(scheduledAt.getTime() + 30 * 60 * 1000);
      const conflict = await this.prisma.siteVisitRequest.findFirst({
        where: {
          id: { not: existing.id },
          status: SiteVisitStatus.CONFIRMED,
          scheduledAt: {
            gte: windowStart,
            lte: windowEnd,
          },
        },
        select: { id: true, visitCode: true },
      });

      if (conflict) {
        throw new ConflictException(
          `Another confirmed appointment (${conflict.visitCode}) overlaps within 30 minutes of this time.`,
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.siteVisitRequest.update({
        where: { id: existing.id },
        data: {
          status: dto.status,
          scheduledAt,
          ...(dto.ownerResponse !== undefined
            ? { ownerResponse: dto.ownerResponse.trim() || null }
            : {}),
        },
        include: VISIT_INCLUDE,
      });

      if (dto.status === SiteVisitStatus.CONFIRMED && existing.enquiryId) {
        await tx.enquiry.update({
          where: { id: existing.enquiryId },
          data: { status: EnquiryStatus.SITE_VISIT_SCHEDULED },
        });
      }

      return saved;
    });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action: `SITE_VISIT_${dto.status}`,
      entityType: 'SiteVisitRequest',
      entityId: updated.id,
      beforeData: { status: existing.status },
      afterData: {
        status: updated.status,
        scheduledAt: scheduledAt ? scheduledAt.toISOString() : null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (dto.status === SiteVisitStatus.CONFIRMED) {
      const when = scheduledAt
        ? `${formatIstDateTime(scheduledAt)} IST`
        : updated.preferredTimeSlot;
      await this.notificationsService.createNotification({
        userId: updated.customerId,
        type: NotificationType.SITE_VISIT_CONFIRMED,
        title: `Site Visit Confirmed (${updated.visitCode})`,
        body: `Your visit for ${existing.property.title} is confirmed for ${when}.`,
        relatedEntityId: updated.id,
        link: `/dashboard/site-visits/${updated.id}`,
      });
      await this.notificationsService.notifyOwnerAdmin({
        type: NotificationType.SITE_VISIT_CONFIRMED,
        title: `Site Visit Confirmed (${updated.visitCode})`,
        body: `Confirmed visit with ${updated.customer.name} for ${existing.property.title} at ${when}.`,
        relatedEntityId: updated.id,
        link: `/admin/site-visits/${updated.id}`,
      });
    } else if (dto.status === SiteVisitStatus.RESCHEDULE_REQUESTED) {
      const when = scheduledAt
        ? `${formatIstDateTime(scheduledAt)} IST`
        : 'a new time';
      await this.notificationsService.createNotification({
        userId: updated.customerId,
        type: NotificationType.SITE_VISIT_RESCHEDULED,
        title: `Site Visit Reschedule (${updated.visitCode})`,
        body: `Consultant proposed rescheduling ${existing.property.title} to ${when}.`,
        relatedEntityId: updated.id,
        link: `/dashboard/site-visits/${updated.id}`,
      });
      await this.notificationsService.notifyOwnerAdmin({
        type: NotificationType.SITE_VISIT_RESCHEDULED,
        title: `Site Visit Rescheduled (${updated.visitCode})`,
        body: `Rescheduled visit with ${updated.customer.name} for ${existing.property.title} to ${when}.`,
        relatedEntityId: updated.id,
        link: `/admin/site-visits/${updated.id}`,
      });
    } else if (dto.status === SiteVisitStatus.CANCELLED) {
      await this.notificationsService.createNotification({
        userId: updated.customerId,
        type: NotificationType.SITE_VISIT_CANCELLED,
        title: `Site Visit Cancelled (${updated.visitCode})`,
        body: `Your site visit request for ${existing.property.title} was cancelled.`,
        relatedEntityId: updated.id,
        link: `/dashboard/site-visits/${updated.id}`,
      });
    }

    return updated;
  }
}

