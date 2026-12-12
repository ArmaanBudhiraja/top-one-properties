import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminCustomersService } from './admin-customers.service';
import { AdminOverviewService } from './admin-overview.service';
import {
  AdminAuditLogsQueryDto,
  AdminCustomersQueryDto,
} from './dto/admin.dto';

@ApiTags('Owner Admin Business')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin')
export class AdminBusinessController {
  constructor(
    private readonly overviewService: AdminOverviewService,
    private readonly customersService: AdminCustomersService,
  ) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Get real-time business overview metrics, charts, and recent activity (OWNER_ADMIN only)',
  })
  @ApiResponse({ status: 200, description: 'Overview metrics returned.' })
  async getOverview() {
    return this.overviewService.getBusinessOverview();
  }

  @Get('customers')
  @ApiOperation({
    summary: 'Search and filter registered customers (secrets strictly excluded)',
  })
  async listCustomers(@Query() query: AdminCustomersQueryDto) {
    return this.customersService.listCustomers(query);
  }

  @Get('customers/:id')
  @ApiOperation({
    summary: 'View safe customer profile, enquiries, visits, conversations, and saved listings',
  })
  async getCustomerDetail(@Param('id') id: string) {
    return this.customersService.getCustomerDetail(id);
  }

  @Get('audit-logs')
  @ApiOperation({
    summary: 'Read-only immutable audit log viewer (OWNER_ADMIN only)',
  })
  async listAuditLogs(@Query() query: AdminAuditLogsQueryDto) {
    return this.overviewService.listAuditLogs(query);
  }
}

