import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnquiryStatus,
  EnquiryType,
  NotificationType,
  PreferredContactMethod,
  Prisma,
  PublicationStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import {
  normalizeEmail,
  normalizeIndianPhone,
} from '../../common/utils/phone.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateEnquiryDto,
  EnquiryQueryDto,
  UpdateEnquiryNotesDto,
  UpdateEnquiryStatusDto,
} from './dto/enquiry.dto';

const ENQUIRY_INCLUDE = {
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
  siteVisits: {
    orderBy: { createdAt: 'desc' as const },
    select: {
      id: true,
      visitCode: true,
      preferredDate: true,
      preferredTimeSlot: true,
      status: true,
      scheduledAt: true,
      ownerResponse: true,
      createdAt: true,
    },
  },
  conversation: {
    select: { id: true, status: true },
  },
};

type FullEnquiry = Prisma.EnquiryGetPayload<{
  include: typeof ENQUIRY_INCLUDE;
}>;

@Injectable()
export class EnquiriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createEnquiry(
    customerId: string,
    dto: CreateEnquiryDto,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const customer = await this.prisma.user.findUniqueOrThrow({
      where: { id: customerId },
      select: { id: true, name: true, email: true, phone: true },
    });

    let propertyTitle: string | null = null;
    if (dto.propertyId) {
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
      propertyTitle = property.title;
    }

    let contactPhone = customer.phone;
    if (dto.contactPhone) {
      const normalized = normalizeIndianPhone(dto.contactPhone);
      if (!normalized) {
        throw new BadRequestException(
          'Please provide a valid 10-digit Indian mobile number.',
        );
      }
      contactPhone = normalized;
    }

    const contactEmail = dto.contactEmail
      ? normalizeEmail(dto.contactEmail)
      : customer.email;

    const subject = dto.subject.trim();
    const message = dto.message.trim();

    // Prevent accidental duplicate submissions within 2 minutes
    const recentWindow = new Date(Date.now() - 2 * 60 * 1000);
    const duplicate = await this.prisma.enquiry.findFirst({
      where: {
        customerId,
        propertyId: dto.propertyId ?? null,
        subject,
        message,
        createdAt: { gte: recentWindow },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException(
        'A matching enquiry was already submitted moments ago.',
      );
    }

    const enquiryCode = `ENQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const created = await this.prisma.enquiry.create({
      data: {
        enquiryCode,
        customerId,
        propertyId: dto.propertyId ?? null,
        type: dto.propertyId
          ? EnquiryType.PROPERTY_ENQUIRY
          : EnquiryType.GENERAL,
        status: EnquiryStatus.SUBMITTED,
        subject,
        message,
        preferredContactMethod:
          dto.preferredContactMethod ?? PreferredContactMethod.PHONE,
        contactPhone,
        contactEmail,
      },
      include: ENQUIRY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: customerId,
      action: 'ENQUIRY_SUBMITTED',
      entityType: 'Enquiry',
      entityId: created.id,
      afterData: {
        enquiryCode: created.enquiryCode,
        propertyId: created.propertyId,
        status: created.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notificationsService.notifyOwnerAdmin({
      type: NotificationType.ENQUIRY_RECEIVED,
      title: `New Enquiry (${created.enquiryCode})`,
      body: propertyTitle
        ? `${customer.name} enquired about ${propertyTitle}.`
        : `${customer.name} submitted a general enquiry: ${subject}`,
      relatedEntityId: created.id,
      link: `/admin/enquiries/${created.id}`,
    });

    return this.serializeCustomerEnquiry(created);
  }

  async listCustomerEnquiries(customerId: string, query: EnquiryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.EnquiryWhereInput = {
      customerId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.propertyId ? { propertyId: query.propertyId } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.enquiry.count({ where }),
      this.prisma.enquiry.findMany({
        where,
        include: ENQUIRY_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items: rows.map((r) => this.serializeCustomerEnquiry(r)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getCustomerEnquiry(customerId: string, enquiryId: string) {
    const row = await this.prisma.enquiry.findFirst({
      where: { id: enquiryId, customerId },
      include: ENQUIRY_INCLUDE,
    });

    if (!row) {
      throw new NotFoundException('Enquiry not found.');
    }

    return this.serializeCustomerEnquiry(row);
  }

  async cancelCustomerEnquiry(
    customerId: string,
    enquiryId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.enquiry.findFirst({
      where: { id: enquiryId, customerId },
    });

    if (!existing) {
      throw new NotFoundException('Enquiry not found.');
    }

    if (
      existing.status === EnquiryStatus.CLOSED ||
      existing.status === EnquiryStatus.CANCELLED
    ) {
      throw new BadRequestException(
        `Enquiry cannot be cancelled in ${existing.status} state.`,
      );
    }

    const updated = await this.prisma.enquiry.update({
      where: { id: existing.id },
      data: { status: EnquiryStatus.CANCELLED },
      include: ENQUIRY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: customerId,
      action: 'ENQUIRY_CANCELLED_BY_CUSTOMER',
      entityType: 'Enquiry',
      entityId: existing.id,
      beforeData: { status: existing.status },
      afterData: { status: EnquiryStatus.CANCELLED },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notificationsService.notifyOwnerAdmin({
      type: NotificationType.ENQUIRY_STATUS_CHANGED,
      title: `Enquiry Cancelled (${updated.enquiryCode})`,
      body: `${updated.customer.name} cancelled their enquiry.`,
      relatedEntityId: updated.id,
      link: `/admin/enquiries/${updated.id}`,
    });

    return this.serializeCustomerEnquiry(updated);
  }

  async listAdminEnquiries(query: EnquiryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.EnquiryWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.propertyId ? { propertyId: query.propertyId } : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { enquiryCode: { contains: query.q.trim(), mode: 'insensitive' } },
              { subject: { contains: query.q.trim(), mode: 'insensitive' } },
              {
                customer: {
                  name: { contains: query.q.trim(), mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.enquiry.count({ where }),
      this.prisma.enquiry.findMany({
        where,
        include: ENQUIRY_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items: rows.map((r) => this.serializeAdminEnquiry(r)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getAdminEnquiry(enquiryId: string) {
    const row = await this.prisma.enquiry.findUnique({
      where: { id: enquiryId },
      include: ENQUIRY_INCLUDE,
    });

    if (!row) {
      throw new NotFoundException('Enquiry not found.');
    }

    const history = await this.prisma.auditLog.findMany({
      where: { entityType: 'Enquiry', entityId: enquiryId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        action: true,
        beforeData: true,
        afterData: true,
        createdAt: true,
        actor: { select: { id: true, name: true, role: true } },
      },
    });

    return {
      ...this.serializeAdminEnquiry(row),
      history,
    };
  }

  async updateEnquiryStatus(
    enquiryId: string,
    dto: UpdateEnquiryStatusDto,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.enquiry.findUnique({
      where: { id: enquiryId },
    });

    if (!existing) {
      throw new NotFoundException('Enquiry not found.');
    }

    const updated = await this.prisma.enquiry.update({
      where: { id: enquiryId },
      data: {
        status: dto.status,
        ...(dto.ownerResponse !== undefined
          ? { ownerResponse: dto.ownerResponse.trim() || null }
          : {}),
      },
      include: ENQUIRY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action: 'ENQUIRY_STATUS_UPDATED',
      entityType: 'Enquiry',
      entityId: enquiryId,
      beforeData: { status: existing.status },
      afterData: { status: updated.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notificationsService.createNotification({
      userId: updated.customerId,
      type: NotificationType.ENQUIRY_STATUS_CHANGED,
      title: `Enquiry Update (${updated.enquiryCode})`,
      body: `Your enquiry status is now ${updated.status.replace(/_/g, ' ')}.`,
      relatedEntityId: updated.id,
      link: `/dashboard/enquiries/${updated.id}`,
    });

    return this.serializeAdminEnquiry(updated);
  }

  async updateInternalNotes(
    enquiryId: string,
    dto: UpdateEnquiryNotesDto,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.enquiry.findUnique({
      where: { id: enquiryId },
    });

    if (!existing) {
      throw new NotFoundException('Enquiry not found.');
    }

    const updated = await this.prisma.enquiry.update({
      where: { id: enquiryId },
      data: { internalNotes: dto.internalNotes.trim() || null },
      include: ENQUIRY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action: 'ENQUIRY_INTERNAL_NOTE_UPDATED',
      entityType: 'Enquiry',
      entityId: enquiryId,
      afterData: { hasInternalNotes: Boolean(updated.internalNotes) },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminEnquiry(updated);
  }

  /**
   * Explicitly strips private internalNotes from all customer-facing responses.
   */
  private serializeCustomerEnquiry(row: FullEnquiry) {
    return {
      id: row.id,
      enquiryCode: row.enquiryCode,
      customerId: row.customerId,
      propertyId: row.propertyId,
      property: row.property
        ? {
            id: row.property.id,
            propertyCode: row.property.propertyCode,
            slug: row.property.slug,
            title: row.property.title,
            location: row.property.showExactLocation
              ? `${row.property.locality}, ${row.property.city}`
              : row.property.approximateAreaLabel ||
                `${row.property.locality}, ${row.property.city}`,
          }
        : null,
      type: row.type,
      status: row.status,
      subject: row.subject,
      message: row.message,
      preferredContactMethod: row.preferredContactMethod,
      contactPhone: row.contactPhone,
      contactEmail: row.contactEmail,
      ownerResponse: row.ownerResponse,
      siteVisits: row.siteVisits,
      conversation: row.conversation,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private serializeAdminEnquiry(row: FullEnquiry) {
    return {
      ...this.serializeCustomerEnquiry(row),
      customer: row.customer,
      internalNotes: row.internalNotes,
    };
  }
}

