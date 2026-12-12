import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaType, PublicationStatus, UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { detectImageSignature } from './magic-bytes.util';
import {
  MEDIA_STORAGE_ADAPTER,
  MediaStorageAdapter,
} from './media-storage.adapter';

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const SAFE_FILENAME_REGEX = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @Inject(MEDIA_STORAGE_ADAPTER)
    private readonly storage: MediaStorageAdapter,
  ) {}

  async uploadPropertyImage(params: {
    propertyId: string;
    actorId: string;
    file: Express.Multer.File;
    altText?: string;
    isPrimary?: boolean;
    ipAddress: string | null;
    userAgent: string | null;
  }) {
    const property = await this.prisma.property.findFirst({
      where: { id: params.propertyId, deletedAt: null },
      select: { id: true, title: true },
    });

    if (!property) {
      throw new NotFoundException('Property not found.');
    }

    if (!params.file || !params.file.buffer || params.file.size === 0) {
      throw new BadRequestException('An image file is required.');
    }

    if (params.file.size > MAX_IMAGE_UPLOAD_BYTES) {
      throw new BadRequestException(
        'Image exceeds maximum allowed size of 5 MB.',
      );
    }

    const verifiedSig = detectImageSignature(params.file.buffer);
    if (!verifiedSig) {
      throw new BadRequestException(
        'Unsupported or invalid image file signature. Only JPEG, PNG, and WEBP images are allowed.',
      );
    }

    const fileId = crypto.randomUUID();
    const safeFilename = `${fileId}.${verifiedSig.extension}`;
    const storageKey = `properties/${safeFilename}`;
    const publicUrl = `/api/v1/media/files/${safeFilename}`;

    await this.storage.saveBuffer(storageKey, params.file.buffer);

    const existingCount = await this.prisma.propertyMedia.count({
      where: { propertyId: property.id },
    });

    const shouldBePrimary = Boolean(params.isPrimary) || existingCount === 0;

    const media = await this.prisma.$transaction(async (tx) => {
      if (shouldBePrimary) {
        await tx.propertyMedia.updateMany({
          where: { propertyId: property.id, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.propertyMedia.create({
        data: {
          propertyId: property.id,
          type: MediaType.IMAGE,
          storageKey,
          url: publicUrl,
          altText: params.altText?.trim() || `${property.title} photograph`,
          mimeType: verifiedSig.mimeType,
          sizeBytes: params.file.size,
          sortOrder: existingCount,
          isPrimary: shouldBePrimary,
        },
      });
    });

    await this.auditService.recordEvent({
      actorId: params.actorId,
      action: 'PROPERTY_MEDIA_UPLOADED',
      entityType: 'PropertyMedia',
      entityId: media.id,
      afterData: {
        propertyId: property.id,
        storageKey,
        mimeType: verifiedSig.mimeType,
        sizeBytes: params.file.size,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return media;
  }

  async deletePropertyMedia(params: {
    propertyId: string;
    mediaId: string;
    actorId: string;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<void> {
    const media = await this.prisma.propertyMedia.findFirst({
      where: {
        id: params.mediaId,
        propertyId: params.propertyId,
      },
    });

    if (!media) {
      throw new NotFoundException('Media item not found for this property.');
    }

    await this.prisma.propertyMedia.delete({
      where: { id: media.id },
    });

    await this.storage.deleteObject(media.storageKey);

    if (media.isPrimary) {
      const nextMedia = await this.prisma.propertyMedia.findFirst({
        where: { propertyId: params.propertyId },
        orderBy: { sortOrder: 'asc' },
      });
      if (nextMedia) {
        await this.prisma.propertyMedia.update({
          where: { id: nextMedia.id },
          data: { isPrimary: true },
        });
      }
    }

    await this.auditService.recordEvent({
      actorId: params.actorId,
      action: 'PROPERTY_MEDIA_DELETED',
      entityType: 'PropertyMedia',
      entityId: media.id,
      beforeData: {
        propertyId: params.propertyId,
        storageKey: media.storageKey,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  async setPrimaryMedia(params: {
    propertyId: string;
    mediaId: string;
    actorId: string;
    ipAddress: string | null;
    userAgent: string | null;
  }) {
    const media = await this.prisma.propertyMedia.findFirst({
      where: { id: params.mediaId, propertyId: params.propertyId },
    });

    if (!media) {
      throw new NotFoundException('Media item not found for this property.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.propertyMedia.updateMany({
        where: { propertyId: params.propertyId, isPrimary: true },
        data: { isPrimary: false },
      });
      return tx.propertyMedia.update({
        where: { id: media.id },
        data: { isPrimary: true },
      });
    });

    await this.auditService.recordEvent({
      actorId: params.actorId,
      action: 'PROPERTY_MEDIA_PRIMARY_SET',
      entityType: 'PropertyMedia',
      entityId: media.id,
      afterData: { propertyId: params.propertyId },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return updated;
  }

  async updateMediaMetadata(params: {
    propertyId: string;
    mediaId: string;
    altText?: string;
    sortOrder?: number;
    actorId: string;
    ipAddress: string | null;
    userAgent: string | null;
  }) {
    const media = await this.prisma.propertyMedia.findFirst({
      where: { id: params.mediaId, propertyId: params.propertyId },
    });

    if (!media) {
      throw new NotFoundException('Media item not found for this property.');
    }

    const updated = await this.prisma.propertyMedia.update({
      where: { id: media.id },
      data: {
        ...(params.altText !== undefined
          ? { altText: params.altText.trim() || null }
          : {}),
        ...(params.sortOrder !== undefined ? { sortOrder: params.sortOrder } : {}),
      },
    });

    await this.auditService.recordEvent({
      actorId: params.actorId,
      action: 'PROPERTY_MEDIA_UPDATED',
      entityType: 'PropertyMedia',
      entityId: media.id,
      afterData: {
        propertyId: params.propertyId,
        altText: updated.altText,
        sortOrder: updated.sortOrder,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return updated;
  }

  async reorderMedia(params: {
    propertyId: string;
    mediaIds: string[];
    actorId: string;
    ipAddress: string | null;
    userAgent: string | null;
  }) {
    const existing = await this.prisma.propertyMedia.findMany({
      where: { propertyId: params.propertyId },
      select: { id: true },
    });
    const validIds = new Set(existing.map((m) => m.id));
    for (const id of params.mediaIds) {
      if (!validIds.has(id)) {
        throw new BadRequestException('Invalid media ID in reorder list.');
      }
    }

    await this.prisma.$transaction(
      params.mediaIds.map((id, idx) =>
        this.prisma.propertyMedia.update({
          where: { id },
          data: { sortOrder: idx },
        }),
      ),
    );

    await this.auditService.recordEvent({
      actorId: params.actorId,
      action: 'PROPERTY_MEDIA_REORDERED',
      entityType: 'Property',
      entityId: params.propertyId,
      afterData: { mediaCount: params.mediaIds.length },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return this.prisma.propertyMedia.findMany({
      where: { propertyId: params.propertyId },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
  }

  async getControlledFileStream(
    rawFilename: string,
    callerRole: UserRole | null,
  ) {
    const cleanName = path.basename(rawFilename);
    if (cleanName !== rawFilename || !SAFE_FILENAME_REGEX.test(cleanName)) {
      throw new BadRequestException('Invalid media filename.');
    }

    const storageKey = `properties/${cleanName}`;
    const media = await this.prisma.propertyMedia.findFirst({
      where: { storageKey },
      include: {
        property: {
          select: {
            publicationStatus: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!media || media.property.deletedAt !== null) {
      throw new NotFoundException('Media file not found.');
    }

    const isPublished =
      media.property.publicationStatus === PublicationStatus.PUBLISHED;
    if (!isPublished && callerRole !== UserRole.OWNER_ADMIN) {
      throw new ForbiddenException(
        'Media for unpublished listings cannot be accessed publicly.',
      );
    }

    const stream = await this.storage.createReadStream(storageKey);
    return {
      stream,
      mimeType: media.mimeType,
      isPublished,
    };
  }
}

