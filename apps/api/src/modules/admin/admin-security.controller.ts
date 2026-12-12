import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Owner Admin Security')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin/security')
export class AdminSecurityController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Owner-only security overview (protected by OWNER_ADMIN RBAC guard)',
  })
  @ApiResponse({ status: 200, description: 'Security overview returned.' })
  @ApiResponse({ status: 403, description: 'Forbidden for customer accounts.' })
  async getSecurityOverview(@CurrentUser() owner: AuthenticatedUser) {
    const [totalCustomers, activeSessions, recentLogins, recentAuditEvents] =
      await Promise.all([
        this.prisma.user.count({
          where: { role: UserRole.CUSTOMER, deletedAt: null },
        }),
        this.prisma.session.count({
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
        }),
        this.prisma.loginHistory.count(),
        this.prisma.auditLog.count(),
      ]);

    return {
      ownerId: owner.userId,
      ownerName: owner.name,
      totalCustomers,
      activeSessions,
      recentLogins,
      recentAuditEvents,
    };
  }
}

