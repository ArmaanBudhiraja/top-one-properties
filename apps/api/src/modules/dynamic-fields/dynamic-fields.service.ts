import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DynamicFieldType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateFieldDefinitionDto,
  UpdateFieldDefinitionDto,
} from './dto/field-definition.dto';
import { PropertyFieldValueInputDto } from './dto/assign-property-fields.dto';

const OPTION_FIELD_TYPES = new Set<DynamicFieldType>([
  DynamicFieldType.SELECT,
  DynamicFieldType.DROPDOWN,
  DynamicFieldType.MULTI_SELECT,
]);

@Injectable()
export class DynamicFieldsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listDefinitions(params: {
    includeInactive?: boolean;
    categoryId?: string;
  }) {
    return this.prisma.propertyFieldDefinition.findMany({
      where: {
        ...(params.includeInactive ? {} : { isActive: true }),
        ...(params.categoryId
          ? {
              OR: [
                {
                  applicableCategories: { none: {} },
                  categoryId: null,
                },
                { categoryId: params.categoryId },
                {
                  applicableCategories: {
                    some: { categoryId: params.categoryId },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        applicableCategories: {
          include: {
            category: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createDefinition(
    dto: CreateFieldDefinitionDto,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existingActive = await this.prisma.propertyFieldDefinition.findFirst({
      where: { key: dto.key, isActive: true },
      select: { id: true },
    });

    if (existingActive) {
      throw new ConflictException(
        `An active dynamic field with key "${dto.key}" already exists.`,
      );
    }

    const cleanedOptions = this.validateOptionsForType(
      dto.fieldType,
      dto.options,
    );

    if (dto.categoryIds && dto.categoryIds.length > 0) {
      await this.ensureCategoriesExist(dto.categoryIds);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const def = await tx.propertyFieldDefinition.create({
        data: {
          name: dto.name.trim(),
          label: dto.label.trim(),
          key: dto.key,
          description: dto.description?.trim() || null,
          fieldType: dto.fieldType,
          options: cleanedOptions ?? Prisma.JsonNull,
          unit: dto.unit?.trim() || null,
          isRequired: dto.isRequired ?? false,
          isFilterable: dto.isFilterable ?? false,
          showOnPublic: dto.showOnPublic ?? true,
          sortOrder: dto.sortOrder ?? 0,
          isActive: true,
        },
      });

      if (dto.categoryIds && dto.categoryIds.length > 0) {
        await tx.propertyFieldCategory.createMany({
          data: dto.categoryIds.map((categoryId) => ({
            fieldDefinitionId: def.id,
            categoryId,
          })),
        });
      }

      return tx.propertyFieldDefinition.findUniqueOrThrow({
        where: { id: def.id },
        include: {
          applicableCategories: {
            include: {
              category: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      });
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'DYNAMIC_FIELD_CREATED',
      entityType: 'PropertyFieldDefinition',
      entityId: created.id,
      afterData: {
        key: created.key,
        fieldType: created.fieldType,
        categoryIds: dto.categoryIds ?? [],
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }

  async updateDefinition(
    id: string,
    dto: UpdateFieldDefinitionDto,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.propertyFieldDefinition.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Dynamic field definition not found.');
    }

    if (dto.isActive === true && !existing.isActive) {
      const duplicateActive =
        await this.prisma.propertyFieldDefinition.findFirst({
          where: { key: existing.key, isActive: true, id: { not: id } },
          select: { id: true },
        });
      if (duplicateActive) {
        throw new ConflictException(
          `Cannot reactivate: another active field with key "${existing.key}" exists.`,
        );
      }
    }

    const cleanedOptions =
      dto.options !== undefined
        ? this.validateOptionsForType(existing.fieldType, dto.options)
        : undefined;

    if (dto.categoryIds !== undefined && dto.categoryIds.length > 0) {
      await this.ensureCategoriesExist(dto.categoryIds);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.propertyFieldDefinition.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.label !== undefined ? { label: dto.label.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() || null }
            : {}),
          ...(cleanedOptions !== undefined
            ? { options: cleanedOptions ?? Prisma.JsonNull }
            : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit.trim() || null } : {}),
          ...(dto.isRequired !== undefined ? { isRequired: dto.isRequired } : {}),
          ...(dto.isFilterable !== undefined
            ? { isFilterable: dto.isFilterable }
            : {}),
          ...(dto.showOnPublic !== undefined
            ? { showOnPublic: dto.showOnPublic }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      if (dto.categoryIds !== undefined) {
        await tx.propertyFieldCategory.deleteMany({
          where: { fieldDefinitionId: id },
        });
        if (dto.categoryIds.length > 0) {
          await tx.propertyFieldCategory.createMany({
            data: dto.categoryIds.map((categoryId) => ({
              fieldDefinitionId: id,
              categoryId,
            })),
          });
        }
      }

      return tx.propertyFieldDefinition.findUniqueOrThrow({
        where: { id },
        include: {
          applicableCategories: {
            include: {
              category: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      });
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'DYNAMIC_FIELD_UPDATED',
      entityType: 'PropertyFieldDefinition',
      entityId: id,
      beforeData: {
        label: existing.label,
        isActive: existing.isActive,
        sortOrder: existing.sortOrder,
      },
      afterData: {
        label: updated.label,
        isActive: updated.isActive,
        sortOrder: updated.sortOrder,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async deactivateDefinition(
    id: string,
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const existing = await this.prisma.propertyFieldDefinition.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Dynamic field definition not found.');
    }

    // Preserves all historical PropertyFieldValue records intact
    const deactivated = await this.prisma.propertyFieldDefinition.update({
      where: { id },
      data: { isActive: false },
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'DYNAMIC_FIELD_DEACTIVATED',
      entityType: 'PropertyFieldDefinition',
      entityId: id,
      beforeData: { key: existing.key, isActive: existing.isActive },
      afterData: { key: existing.key, isActive: false },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return deactivated;
  }

  async assignPropertyValues(
    propertyId: string,
    values: PropertyFieldValueInputDto[],
    actorId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const property = await this.prisma.property.findFirst({
      where: { id: propertyId, deletedAt: null },
      select: { id: true, categoryId: true },
    });

    if (!property) {
      throw new NotFoundException('Property not found.');
    }

    const defIds = values.map((v) => v.fieldDefinitionId);
    const definitions = await this.prisma.propertyFieldDefinition.findMany({
      where: { id: { in: defIds } },
      include: { applicableCategories: true },
    });
    const defMap = new Map(definitions.map((d) => [d.id, d]));

    const normalizedRows: Array<{
      fieldDefinitionId: string;
      data: {
        valueText: string | null;
        valueNumber: number | null;
        valueDecimal: Prisma.Decimal | null;
        valueBoolean: boolean | null;
        valueDate: Date | null;
        valueJson: Prisma.InputJsonValue | typeof Prisma.JsonNull;
      };
    }> = [];

    for (const item of values) {
      const def = defMap.get(item.fieldDefinitionId);
      if (!def || !def.isActive) {
        throw new BadRequestException(
          `Dynamic field "${item.fieldDefinitionId}" does not exist or is inactive.`,
        );
      }

      const categoryIds = def.applicableCategories.map((c) => c.categoryId);
      if (def.categoryId) categoryIds.push(def.categoryId);
      if (categoryIds.length > 0 && !categoryIds.includes(property.categoryId)) {
        throw new BadRequestException(
          `Field "${def.label}" does not apply to this property's category.`,
        );
      }

      const typedData = this.validateAndCoerceValue(def, item.value);
      normalizedRows.push({
        fieldDefinitionId: def.id,
        data: typedData,
      });
    }

    await this.prisma.$transaction(async (tx) => {
      for (const row of normalizedRows) {
        await tx.propertyFieldValue.upsert({
          where: {
            propertyId_fieldDefinitionId: {
              propertyId: property.id,
              fieldDefinitionId: row.fieldDefinitionId,
            },
          },
          create: {
            propertyId: property.id,
            fieldDefinitionId: row.fieldDefinitionId,
            ...row.data,
          },
          update: row.data,
        });
      }
    });

    await this.auditService.recordEvent({
      actorId,
      action: 'PROPERTY_DYNAMIC_FIELDS_UPDATED',
      entityType: 'Property',
      entityId: property.id,
      afterData: { updatedFieldIds: defIds },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.prisma.propertyFieldValue.findMany({
      where: { propertyId: property.id },
      include: {
        fieldDefinition: true,
      },
      orderBy: { fieldDefinition: { sortOrder: 'asc' } },
    });
  }

  private validateOptionsForType(
    fieldType: DynamicFieldType,
    options?: string[],
  ): string[] | null {
    if (!OPTION_FIELD_TYPES.has(fieldType)) {
      return null;
    }
    const cleaned = (options || [])
      .map((o) => o.trim())
      .filter((o) => o.length > 0);
    if (cleaned.length === 0) {
      throw new BadRequestException(
        `Field type ${fieldType} requires at least one non-empty option.`,
      );
    }
    return Array.from(new Set(cleaned));
  }

  private async ensureCategoriesExist(categoryIds: string[]): Promise<void> {
    const count = await this.prisma.propertyCategory.count({
      where: { id: { in: categoryIds } },
    });
    if (count !== categoryIds.length) {
      throw new BadRequestException('One or more categoryIds are invalid.');
    }
  }

  private validateAndCoerceValue(
    def: {
      label: string;
      fieldType: DynamicFieldType;
      options: Prisma.JsonValue;
      isRequired: boolean;
    },
    rawValue: unknown,
  ) {
    const empty = {
      valueText: null,
      valueNumber: null,
      valueDecimal: null,
      valueBoolean: null,
      valueDate: null,
      valueJson: Prisma.JsonNull,
    };

    switch (def.fieldType) {
      case DynamicFieldType.TEXT: {
        if (typeof rawValue !== 'string' || !rawValue.trim()) {
          throw new BadRequestException(
            `Field "${def.label}" must be a non-empty text string.`,
          );
        }
        return { ...empty, valueText: rawValue.trim() };
      }

      case DynamicFieldType.NUMBER: {
        const num =
          typeof rawValue === 'number' ? rawValue : Number(rawValue);
        if (!Number.isInteger(num)) {
          throw new BadRequestException(
            `Field "${def.label}" must be a whole integer.`,
          );
        }
        return { ...empty, valueNumber: num };
      }

      case DynamicFieldType.DECIMAL: {
        const dec =
          typeof rawValue === 'number' ? rawValue : Number(rawValue);
        if (!Number.isFinite(dec)) {
          throw new BadRequestException(
            `Field "${def.label}" must be a valid decimal number.`,
          );
        }
        return { ...empty, valueDecimal: new Prisma.Decimal(dec) };
      }

      case DynamicFieldType.BOOLEAN: {
        if (typeof rawValue !== 'boolean') {
          throw new BadRequestException(
            `Field "${def.label}" must be a boolean (true or false).`,
          );
        }
        return { ...empty, valueBoolean: rawValue };
      }

      case DynamicFieldType.SELECT:
      case DynamicFieldType.DROPDOWN: {
        const allowed = Array.isArray(def.options)
          ? (def.options as string[])
          : [];
        if (typeof rawValue !== 'string' || !allowed.includes(rawValue)) {
          throw new BadRequestException(
            `Field "${def.label}" must be one of: ${allowed.join(', ')}.`,
          );
        }
        return { ...empty, valueText: rawValue };
      }

      case DynamicFieldType.MULTI_SELECT: {
        const allowed = Array.isArray(def.options)
          ? (def.options as string[])
          : [];
        if (
          !Array.isArray(rawValue) ||
          rawValue.length === 0 ||
          !rawValue.every(
            (v) => typeof v === 'string' && allowed.includes(v),
          )
        ) {
          throw new BadRequestException(
            `Field "${def.label}" must be a non-empty array chosen from: ${allowed.join(', ')}.`,
          );
        }
        return { ...empty, valueJson: rawValue };
      }

      case DynamicFieldType.DATE: {
        if (typeof rawValue !== 'string' || Number.isNaN(Date.parse(rawValue))) {
          throw new BadRequestException(
            `Field "${def.label}" must be a valid ISO date string.`,
          );
        }
        return { ...empty, valueDate: new Date(rawValue) };
      }
    }
  }
}

