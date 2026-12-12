import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { redactSensitiveData } from '../../common/logger/structured-logger.service';

export interface AuditEventInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface LoginAttemptInput {
  userId?: string | null;
  identifier: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  success: boolean;
  failureReason?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async recordEvent(input: AuditEventInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        beforeData: input.beforeData
          ? (redactSensitiveData(input.beforeData) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        afterData: input.afterData
          ? (redactSensitiveData(input.afterData) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  async recordLoginAttempt(input: LoginAttemptInput): Promise<void> {
    await this.prisma.loginHistory.create({
      data: {
        userId: input.userId ?? null,
        identifier: input.identifier,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        success: input.success,
        failureReason: input.failureReason ?? null,
      },
    });
  }
}

