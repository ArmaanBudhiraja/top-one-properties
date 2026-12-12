import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AreaUnit,
  DynamicFieldType,
  Prisma,
  PublicationStatus,
} from '@prisma/client';
import { AreaUnit as SharedAreaUnit, toSquareFeet } from '@top-one/shared';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { AdminPropertyQueryDto, PropertyQueryDto } from './dto/property-query.dto';
import {
  UpdateAvailabilityDto,
  UpdatePropertyDto,
} from './dto/update-property.dto';

export const PROPERTY_INCLUDE = {
  category: {
    select: { id: true, name: true, slug: true },
  },
  media: {
    orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }],
  },
  dynamicValues: {
    include: {
      fieldDefinition: true,
    },
    orderBy: {
      fieldDefinition: { sortOrder: 'asc' as const },
    },
  },
};

type FullPropertyRecord = Prisma.PropertyGetPayload<{
  include: typeof PROPERTY_INCLUDE;
}>;

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listActiveCategories() {
    const categories = await this.prisma.propertyCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            properties: {
              where: {
                publicationStatus: PublicationStatus.PUBLISHED,
                deletedAt: null,
              },
            },
          },
        },
      },
    });

    return categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      sortOrder: cat.sortOrder,
      publishedCount: cat._count.properties,
    }));
  }

  async listPublicFeatured(limit = 6) {
    const items = await this.prisma.property.findMany({
      where: {
        publicationStatus: PublicationStatus.PUBLISHED,
        deletedAt: null,
        isFeatured: true,
      },
      include: PROPERTY_INCLUDE,
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(limit, 12),
    });

    return items.map((p) => this.serializePublicProperty(p));
  }

  async listPublicProperties(query: PropertyQueryDto) {
    return this.queryProperties(query, false);
  }

  async getPublicBySlug(slug: string) {
    const property = await this.prisma.property.findFirst({
      where: {
        slug,
        publicationStatus: PublicationStatus.PUBLISHED,
        deletedAt: null,
      },
      include: PROPERTY_INCLUDE,
    });

    if (!property) {
      throw new NotFoundException('Property listing not found.');
    }

    await this.prisma.property.update({
      where: { id: property.id },
      data: { viewCount: { increment: 1 } },
    });

    return this.serializePublicProperty(property);
  }

  async listAdminProperties(query: AdminPropertyQueryDto) {
    return this.queryProperties(query, true);
  }

  async getAdminById(id: string) {
    const property = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
      include: PROPERTY_INCLUDE,
    });

    if (!property) {
      throw new NotFoundException('Property not found.');
    }

    return this.serializeAdminProperty(property);
  }

  async createProperty(
    dto: CreatePropertyDto,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const category = await this.prisma.propertyCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category || !category.isActive) {
      throw new BadRequestException('Invalid or inactive property category.');
    }

    const slug = await this.resolveUniqueSlug(dto.slug || dto.title);
    const propertyCode = dto.propertyCode?.trim() || (await this.generatePropertyCode());

    if (dto.propertyCode) {
      const codeExists = await this.prisma.property.findUnique({
        where: { propertyCode },
        select: { id: true },
      });
      if (codeExists) {
        throw new ConflictException(
          `Property code "${propertyCode}" already exists.`,
        );
      }
    }

    const areaSqFt = toSquareFeet(
      dto.areaValue,
      dto.areaUnit as unknown as SharedAreaUnit,
    );
    const publicationStatus = dto.publicationStatus ?? PublicationStatus.DRAFT;
    const now = new Date();

    const created = await this.prisma.property.create({
      data: {
        propertyCode,
        slug,
        title: dto.title.trim(),
        description: dto.description.trim(),
        categoryId: category.id,
        listingType: dto.listingType,
        price: dto.price !== undefined && dto.price !== null ? dto.price : null,
        currency: dto.currency || 'INR',
        priceNegotiable: dto.priceNegotiable ?? false,
        showPrice: dto.showPrice ?? true,
        city: dto.city?.trim() || 'Ambala City',
        state: dto.state?.trim() || 'Haryana',
        country: dto.country?.trim() || 'India',
        locality: dto.locality.trim(),
        approximateAreaLabel:
          dto.approximateAreaLabel?.trim() ||
          `${dto.locality.trim()}, ${dto.city?.trim() || 'Ambala City'}`,
        addressLine: dto.addressLine?.trim() || null,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        showExactLocation: dto.showExactLocation ?? true,
        areaValue: dto.areaValue,
        areaUnit: dto.areaUnit,
        areaSqFt,
        features: (dto.features || []).map((f) => f.trim()).filter(Boolean),
        availabilityStatus: dto.availabilityStatus,
        publicationStatus,
        isFeatured: dto.isFeatured ?? false,
        seoTitle: dto.seoTitle?.trim() || null,
        seoDescription: dto.seoDescription?.trim() || null,
        contactPhone: dto.contactPhone?.trim() || null,
        contactEmail: dto.contactEmail?.trim() || null,
        createdById: actorId,
        publishedAt:
          publicationStatus === PublicationStatus.PUBLISHED ? now : null,
        archivedAt:
          publicationStatus === PublicationStatus.ARCHIVED ? now : null,
      },
      include: PROPERTY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_CREATED',
      entityType: 'Property',
      entityId: created.id,
      afterData: {
        propertyCode: created.propertyCode,
        slug: created.slug,
        publicationStatus: created.publicationStatus,
        availabilityStatus: created.availabilityStatus,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminProperty(created);
  }

  async updateProperty(
    id: string,
    dto: UpdatePropertyDto,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Property not found.');
    }

    if (dto.categoryId) {
      const category = await this.prisma.propertyCategory.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category || !category.isActive) {
        throw new BadRequestException('Invalid or inactive property category.');
      }
    }

    const nextAreaValue = dto.areaValue ?? Number(existing.areaValue);
    const nextAreaUnit = dto.areaUnit ?? existing.areaUnit;
    const nextAreaSqFt = toSquareFeet(
      nextAreaValue,
      nextAreaUnit as unknown as SharedAreaUnit,
    );

    const updated = await this.prisma.property.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.listingType !== undefined
          ? { listingType: dto.listingType }
          : {}),
        ...(dto.price !== undefined ? { price: dto.price } : {}),
        ...(dto.priceNegotiable !== undefined
          ? { priceNegotiable: dto.priceNegotiable }
          : {}),
        ...(dto.showPrice !== undefined ? { showPrice: dto.showPrice } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
        ...(dto.state !== undefined ? { state: dto.state.trim() } : {}),
        ...(dto.country !== undefined ? { country: dto.country.trim() } : {}),
        ...(dto.locality !== undefined ? { locality: dto.locality.trim() } : {}),
        ...(dto.approximateAreaLabel !== undefined
          ? { approximateAreaLabel: dto.approximateAreaLabel.trim() || null }
          : {}),
        ...(dto.addressLine !== undefined
          ? { addressLine: dto.addressLine.trim() || null }
          : {}),
        ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
        ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
        ...(dto.showExactLocation !== undefined
          ? { showExactLocation: dto.showExactLocation }
          : {}),
        ...(dto.areaValue !== undefined ? { areaValue: dto.areaValue } : {}),
        ...(dto.areaUnit !== undefined ? { areaUnit: dto.areaUnit } : {}),
        areaSqFt: nextAreaSqFt,
        ...(dto.features !== undefined
          ? {
              features: dto.features.map((f) => f.trim()).filter(Boolean),
            }
          : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.seoTitle !== undefined
          ? { seoTitle: dto.seoTitle?.trim() || null }
          : {}),
        ...(dto.seoDescription !== undefined
          ? { seoDescription: dto.seoDescription?.trim() || null }
          : {}),
        ...(dto.contactPhone !== undefined
          ? { contactPhone: dto.contactPhone?.trim() || null }
          : {}),
        ...(dto.contactEmail !== undefined
          ? { contactEmail: dto.contactEmail?.trim() || null }
          : {}),
      },
      include: PROPERTY_INCLUDE,
    });

    const priceChanged =
      dto.price !== undefined &&
      Number(existing.price ?? -1) !== Number(updated.price ?? -1);
    const visibilityChanged =
      (dto.showPrice !== undefined && dto.showPrice !== existing.showPrice) ||
      (dto.showExactLocation !== undefined &&
        dto.showExactLocation !== existing.showExactLocation);

    await this.auditService.recordEvent({
      actorId,
      action: priceChanged
        ? 'PROPERTY_PRICE_CHANGED'
        : visibilityChanged
          ? 'PROPERTY_VISIBILITY_CHANGED'
          : 'PROPERTY_UPDATED',
      entityType: 'Property',
      entityId: updated.id,
      beforeData: {
        price: existing.price ? Number(existing.price) : null,
        showPrice: existing.showPrice,
        showExactLocation: existing.showExactLocation,
        isFeatured: existing.isFeatured,
      },
      afterData: {
        price: updated.price ? Number(updated.price) : null,
        showPrice: updated.showPrice,
        showExactLocation: updated.showExactLocation,
        isFeatured: updated.isFeatured,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminProperty(updated);
  }

  async publishProperty(
    id: string,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Property not found.');
    }

    const updated = await this.prisma.property.update({
      where: { id },
      data: {
        publicationStatus: PublicationStatus.PUBLISHED,
        publishedAt: existing.publishedAt ?? new Date(),
        archivedAt: null,
      },
      include: PROPERTY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_PUBLISHED',
      entityType: 'Property',
      entityId: updated.id,
      beforeData: { publicationStatus: existing.publicationStatus },
      afterData: { publicationStatus: updated.publicationStatus },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminProperty(updated);
  }

  async unpublishProperty(
    id: string,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Property not found.');
    }

    const updated = await this.prisma.property.update({
      where: { id },
      data: {
        publicationStatus: PublicationStatus.DRAFT,
        archivedAt: null,
      },
      include: PROPERTY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_UNPUBLISHED',
      entityType: 'Property',
      entityId: updated.id,
      beforeData: { publicationStatus: existing.publicationStatus },
      afterData: { publicationStatus: updated.publicationStatus },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminProperty(updated);
  }

  async archiveProperty(
    id: string,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Property not found.');
    }

    const updated = await this.prisma.property.update({
      where: { id },
      data: {
        publicationStatus: PublicationStatus.ARCHIVED,
        archivedAt: new Date(),
      },
      include: PROPERTY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_ARCHIVED',
      entityType: 'Property',
      entityId: updated.id,
      beforeData: { publicationStatus: existing.publicationStatus },
      afterData: { publicationStatus: updated.publicationStatus },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminProperty(updated);
  }

  async updateAvailability(
    id: string,
    dto: UpdateAvailabilityDto,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Property not found.');
    }

    const updated = await this.prisma.property.update({
      where: { id },
      data: { availabilityStatus: dto.availabilityStatus },
      include: PROPERTY_INCLUDE,
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_AVAILABILITY_CHANGED',
      entityType: 'Property',
      entityId: updated.id,
      beforeData: { availabilityStatus: existing.availabilityStatus },
      afterData: { availabilityStatus: updated.availabilityStatus },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.serializeAdminProperty(updated);
  }

  async softDeleteProperty(
    id: string,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Property not found.');
    }

    const now = new Date();
    await this.prisma.property.update({
      where: { id },
      data: {
        deletedAt: now,
        publicationStatus: PublicationStatus.ARCHIVED,
        archivedAt: now,
      },
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_SOFT_DELETED',
      entityType: 'Property',
      entityId: id,
      beforeData: {
        propertyCode: existing.propertyCode,
        publicationStatus: existing.publicationStatus,
      },
      afterData: { deletedAt: now.toISOString() },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Property archived and removed from active listings.' };
  }

  private async queryProperties(
    query: AdminPropertyQueryDto,
    isAdmin: boolean,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 9;
    const skip = (page - 1) * limit;

    const where: Prisma.PropertyWhereInput = {
      deletedAt: null,
      ...(isAdmin
        ? query.publicationStatus
          ? { publicationStatus: query.publicationStatus }
          : {}
        : { publicationStatus: PublicationStatus.PUBLISHED }),
    };

    if (query.q?.trim()) {
      const term = query.q.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { locality: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
        { propertyCode: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    if (query.city?.trim()) {
      where.city = { contains: query.city.trim(), mode: 'insensitive' };
    }
    if (query.locality?.trim()) {
      where.locality = { contains: query.locality.trim(), mode: 'insensitive' };
    }
    if (query.category?.trim()) {
      where.category = { slug: query.category.trim(), isActive: true };
    }
    if (query.listingType) {
      where.listingType = query.listingType;
    }
    if (query.availabilityStatus) {
      where.availabilityStatus = query.availabilityStatus;
    }
    if (query.featured !== undefined) {
      where.isFeatured = query.featured;
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      if (!isAdmin) {
        // Prevent inferring hidden prices via range filters on public endpoints
        where.showPrice = true;
      }
      where.price = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }

    if (query.minArea !== undefined || query.maxArea !== undefined) {
      const unit = (query.areaUnit ?? AreaUnit.SQ_FT) as unknown as SharedAreaUnit;
      where.areaSqFt = {
        ...(query.minArea !== undefined
          ? { gte: toSquareFeet(query.minArea, unit) }
          : {}),
        ...(query.maxArea !== undefined
          ? { lte: toSquareFeet(query.maxArea, unit) }
          : {}),
      };
    }

    let orderBy: Prisma.PropertyOrderByWithRelationInput[] = [
      { publishedAt: 'desc' },
      { createdAt: 'desc' },
    ];
    if (query.sort === 'price-asc') {
      orderBy = [{ price: 'asc' }, { createdAt: 'desc' }];
    } else if (query.sort === 'price-desc') {
      orderBy = [{ price: 'desc' }, { createdAt: 'desc' }];
    } else if (query.sort === 'area-desc') {
      orderBy = [{ areaSqFt: 'desc' }, { createdAt: 'desc' }];
    }

    const [total, rows] = await Promise.all([
      this.prisma.property.count({ where }),
      this.prisma.property.findMany({
        where,
        include: PROPERTY_INCLUDE,
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: rows.map((p) =>
        isAdmin ? this.serializeAdminProperty(p) : this.serializePublicProperty(p),
      ),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  public serializePublicProperty(p: FullPropertyRecord) {
    const activeAttributes = p.dynamicValues
      .filter((dv) => dv.fieldDefinition.isActive && dv.fieldDefinition.showOnPublic)
      .map((dv) => ({
        key: dv.fieldDefinition.key,
        label: dv.fieldDefinition.label,
        unit: dv.fieldDefinition.unit,
        fieldType: dv.fieldDefinition.fieldType,
        value: this.extractTypedValue(dv),
      }))
      .filter((attr) => attr.value !== null);

    return {
      id: p.id,
      propertyCode: p.propertyCode,
      slug: p.slug,
      title: p.title,
      description: p.description,
      category: p.category,
      listingType: p.listingType,
      // Respect price visibility server-side
      price: p.showPrice && p.price !== null ? Number(p.price) : null,
      currency: p.currency,
      priceNegotiable: p.showPrice ? p.priceNegotiable : false,
      showPrice: p.showPrice,
      city: p.city,
      state: p.state,
      country: p.country,
      locality: p.locality,
      approximateAreaLabel:
        p.approximateAreaLabel || `${p.locality}, ${p.city}`,
      // Respect exact location visibility server-side
      addressLine: p.showExactLocation ? p.addressLine : null,
      latitude:
        p.showExactLocation && p.latitude !== null ? Number(p.latitude) : null,
      longitude:
        p.showExactLocation && p.longitude !== null
          ? Number(p.longitude)
          : null,
      showExactLocation: p.showExactLocation,
      areaValue: Number(p.areaValue),
      areaUnit: p.areaUnit,
      areaSqFt: Number(p.areaSqFt),
      features: p.features,
      availabilityStatus: p.availabilityStatus,
      publicationStatus: p.publicationStatus,
      isFeatured: p.isFeatured,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      contactPhone: p.contactPhone,
      contactEmail: p.contactEmail,
      publishedAt: p.publishedAt,
      createdAt: p.createdAt,
      media: p.media.map((m) => ({
        id: m.id,
        type: m.type,
        url: m.url,
        altText: m.altText,
        sortOrder: m.sortOrder,
        isPrimary: m.isPrimary,
      })),
      attributes: activeAttributes,
    };
  }

  private serializeAdminProperty(p: FullPropertyRecord) {
    return {
      id: p.id,
      propertyCode: p.propertyCode,
      slug: p.slug,
      title: p.title,
      description: p.description,
      category: p.category,
      listingType: p.listingType,
      price: p.price !== null ? Number(p.price) : null,
      currency: p.currency,
      priceNegotiable: p.priceNegotiable,
      showPrice: p.showPrice,
      city: p.city,
      state: p.state,
      country: p.country,
      locality: p.locality,
      approximateAreaLabel: p.approximateAreaLabel,
      addressLine: p.addressLine,
      latitude: p.latitude !== null ? Number(p.latitude) : null,
      longitude: p.longitude !== null ? Number(p.longitude) : null,
      showExactLocation: p.showExactLocation,
      areaValue: Number(p.areaValue),
      areaUnit: p.areaUnit,
      areaSqFt: Number(p.areaSqFt),
      features: p.features,
      availabilityStatus: p.availabilityStatus,
      publicationStatus: p.publicationStatus,
      isFeatured: p.isFeatured,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      contactPhone: p.contactPhone,
      contactEmail: p.contactEmail,
      viewCount: p.viewCount,
      publishedAt: p.publishedAt,
      archivedAt: p.archivedAt,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      media: p.media,
      attributes: p.dynamicValues.map((dv) => ({
        id: dv.id,
        fieldDefinitionId: dv.fieldDefinitionId,
        key: dv.fieldDefinition.key,
        label: dv.fieldDefinition.label,
        unit: dv.fieldDefinition.unit,
        fieldType: dv.fieldDefinition.fieldType,
        isActive: dv.fieldDefinition.isActive,
        value: this.extractTypedValue(dv),
      })),
    };
  }

  private extractTypedValue(dv: {
    valueText: string | null;
    valueNumber: number | null;
    valueDecimal: Prisma.Decimal | null;
    valueBoolean: boolean | null;
    valueDate: Date | null;
    valueJson: Prisma.JsonValue;
    fieldDefinition: { fieldType: DynamicFieldType };
  }): string | number | boolean | string[] | null {
    switch (dv.fieldDefinition.fieldType) {
      case DynamicFieldType.NUMBER:
        return dv.valueNumber;
      case DynamicFieldType.DECIMAL:
        return dv.valueDecimal !== null ? Number(dv.valueDecimal) : null;
      case DynamicFieldType.BOOLEAN:
        return dv.valueBoolean;
      case DynamicFieldType.DATE:
        return dv.valueDate ? dv.valueDate.toISOString() : null;
      case DynamicFieldType.MULTI_SELECT:
        return Array.isArray(dv.valueJson)
          ? (dv.valueJson as string[])
          : null;
      default:
        return dv.valueText;
    }
  }

  private async resolveUniqueSlug(rawTitleOrSlug: string): Promise<string> {
    const base = rawTitleOrSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 140) || 'property-listing';

    const existing = await this.prisma.property.findUnique({
      where: { slug: base },
      select: { id: true },
    });

    if (!existing) return base;
    return `${base}-${crypto.randomBytes(3).toString('hex')}`;
  }

  private async generatePropertyCode(): Promise<string> {
    const count = await this.prisma.property.count();
    const seq = 101 + count;
    const candidate = `TOP-AMB-${seq}`;
    const exists = await this.prisma.property.findUnique({
      where: { propertyCode: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
    return `TOP-AMB-${Date.now().toString().slice(-5)}`;
  }
}

