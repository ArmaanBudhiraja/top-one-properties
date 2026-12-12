import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BUSINESS_INFO } from '@top-one/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateTestimonialDto,
  UpdateCmsSectionDto,
  UpdateTestimonialDto,
} from './dto/admin.dto';

const FORBIDDEN_CMS_KEYS_RE =
  /(password|passwordHash|jwt|secret|otp|pepper|token|apikey|smtp|privatekey|databaseUrl)/i;

const DEFAULT_CMS_SECTIONS: Record<
  string,
  { title: string; content: Record<string, unknown> }
> = {
  home_hero: {
    title: 'Hero Section',
    content: {
      headline: BUSINESS_INFO.tagline,
      subheadline:
        'Trusted residential, commercial, and land advisory in Ambala City and surrounding regions.',
      badgeText: BUSINESS_INFO.officeAddress,
    },
  },
  about_company: {
    title: 'About Top One Properties',
    content: {
      heading: 'Direct Principal-Led Advisory Since Day One',
      summary:
        'Led by Deepak Budhiraja at Manav Chowk, Ambala City, Top One Properties delivers transparent, high-trust property consulting for buyers, investors, and families.',
      yearsExperienceText: 'Deep local Ambala & Haryana market knowledge',
    },
  },
  site_contact: {
    title: 'Business & Contact Settings',
    content: {
      businessName: BUSINESS_INFO.name,
      tagline: BUSINESS_INFO.tagline,
      consultantName: BUSINESS_INFO.ownerName,
      designation: BUSINESS_INFO.designation,
      phone: BUSINESS_INFO.phone,
      whatsappNumber: BUSINESS_INFO.phone,
      email: 'contact@toponeproperties.in',
      officeAddress: BUSINESS_INFO.officeAddress,
      marketFocus: BUSINESS_INFO.primaryMarket,
      businessDescription:
        'Trusted residential, commercial, plot, and agricultural real estate consultancy in Ambala City.',
      facebookUrl: '',
      instagramUrl: '',
      youtubeUrl: '',
      preferWhatsApp: true,
      preferPhoneCalls: true,
    },
  },
  footer_info: {
    title: 'Footer Information',
    content: {
      summary:
        'Dedicated real estate advisory led by Deepak Budhiraja (Real Estate Consultant), serving Ambala and surrounding areas.',
      copyrightNote: 'All rights reserved.',
    },
  },
  seo_metadata: {
    title: 'Website SEO Metadata',
    content: {
      defaultTitle: `${BUSINESS_INFO.name} — ${BUSINESS_INFO.tagline} | Real Estate in Ambala`,
      defaultDescription:
        'Discover verified residential, commercial, plot, and agricultural properties in Ambala City and surrounding areas with Deepak Budhiraja.',
    },
  },
};

function assertSafeContentObject(
  obj: unknown,
  pathPrefix = '',
): Record<string, unknown> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new BadRequestException('Content must be a valid JSON object.');
  }

  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    if (FORBIDDEN_CMS_KEYS_RE.test(key)) {
      throw new BadRequestException(
        `Setting key "${pathPrefix}${key}" is forbidden in business CMS settings.`,
      );
    }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      assertSafeContentObject(val, `${pathPrefix}${key}.`);
    }
  }

  return obj as Record<string, unknown>;
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async ensureDefaultSections(): Promise<void> {
    const existing = await this.prisma.cmsContent.findMany({
      select: { sectionKey: true },
    });
    const present = new Set(existing.map((e) => e.sectionKey));

    for (const [sectionKey, defaults] of Object.entries(DEFAULT_CMS_SECTIONS)) {
      if (!present.has(sectionKey)) {
        await this.prisma.cmsContent.create({
          data: {
            sectionKey,
            title: defaults.title,
            content: defaults.content as Prisma.InputJsonValue,
            isPublished: true,
          },
        });
      }
    }
  }

  async getPublicContent() {
    await this.ensureDefaultSections();

    const [sections, testimonials] = await Promise.all([
      this.prisma.cmsContent.findMany({
        where: { isPublished: true },
        select: {
          sectionKey: true,
          title: true,
          content: true,
          updatedAt: true,
        },
      }),
      this.prisma.testimonial.findMany({
        where: { isPublished: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          customerName: true,
          location: true,
          quote: true,
          rating: true,
        },
      }),
    ]);

    const sectionMap: Record<
      string,
      { title: string; content: Record<string, unknown>; updatedAt: Date }
    > = {};
    for (const s of sections) {
      sectionMap[s.sectionKey] = {
        title: s.title,
        content: (s.content ?? {}) as Record<string, unknown>,
        updatedAt: s.updatedAt,
      };
    }

    return {
      sections: sectionMap,
      testimonials,
    };
  }

  async listAdminSections() {
    await this.ensureDefaultSections();
    return this.prisma.cmsContent.findMany({
      orderBy: { sectionKey: 'asc' },
      include: {
        updatedBy: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async updateCmsSection(
    sectionKey: string,
    dto: UpdateCmsSectionDto,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const cleanKey = sectionKey.trim().toLowerCase();
    if (!/^[a-z0-9_]{2,64}$/.test(cleanKey)) {
      throw new BadRequestException('Invalid CMS sectionKey format.');
    }

    const safeContent = assertSafeContentObject(dto.content);
    const existing = await this.prisma.cmsContent.findUnique({
      where: { sectionKey: cleanKey },
    });

    const fallbackTitle =
      DEFAULT_CMS_SECTIONS[cleanKey]?.title || cleanKey.replace(/_/g, ' ');

    const updated = await this.prisma.cmsContent.upsert({
      where: { sectionKey: cleanKey },
      update: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        content: safeContent as Prisma.InputJsonValue,
        ...(dto.isPublished !== undefined
          ? { isPublished: dto.isPublished }
          : {}),
        updatedById: ownerId,
      },
      create: {
        sectionKey: cleanKey,
        title: dto.title?.trim() || fallbackTitle,
        content: safeContent as Prisma.InputJsonValue,
        isPublished: dto.isPublished ?? true,
        updatedById: ownerId,
      },
    });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action:
        cleanKey === 'site_contact'
          ? 'BUSINESS_SETTINGS_UPDATED'
          : 'CMS_CONTENT_UPDATED',
      entityType: 'CmsContent',
      entityId: updated.id,
      beforeData: existing
        ? {
            sectionKey: existing.sectionKey,
            isPublished: existing.isPublished,
          }
        : undefined,
      afterData: {
        sectionKey: updated.sectionKey,
        isPublished: updated.isPublished,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async listAdminTestimonials() {
    return this.prisma.testimonial.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createTestimonial(
    dto: CreateTestimonialDto,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const created = await this.prisma.testimonial.create({
      data: {
        customerName: dto.customerName.trim(),
        location: dto.location?.trim() || null,
        quote: dto.quote.trim(),
        rating: dto.rating ?? 5,
        isPublished: dto.isPublished ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action: 'TESTIMONIAL_CREATED',
      entityType: 'Testimonial',
      entityId: created.id,
      afterData: {
        customerName: created.customerName,
        isPublished: created.isPublished,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }

  async updateTestimonial(
    id: string,
    dto: UpdateTestimonialDto,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.testimonial.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Testimonial not found.');
    }

    const updated = await this.prisma.testimonial.update({
      where: { id },
      data: {
        ...(dto.customerName !== undefined
          ? { customerName: dto.customerName.trim() }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location?.trim() || null }
          : {}),
        ...(dto.quote !== undefined ? { quote: dto.quote.trim() } : {}),
        ...(dto.rating !== undefined ? { rating: dto.rating } : {}),
        ...(dto.isPublished !== undefined
          ? { isPublished: dto.isPublished }
          : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action: 'TESTIMONIAL_UPDATED',
      entityType: 'Testimonial',
      entityId: id,
      beforeData: { isPublished: existing.isPublished },
      afterData: { isPublished: updated.isPublished },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async deleteTestimonial(
    id: string,
    ownerId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.testimonial.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Testimonial not found.');
    }

    await this.prisma.testimonial.delete({ where: { id } });

    await this.auditService.recordEvent({
      actorId: ownerId,
      action: 'TESTIMONIAL_DELETED',
      entityType: 'Testimonial',
      entityId: id,
      beforeData: { customerName: existing.customerName },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true, id };
  }
}
