import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import {
  AdminUpdateSiteVisitDto,
  SiteVisitQueryDto,
} from './dto/site-visit.dto';
import { SiteVisitsService } from './site-visits.service';

@ApiTags('Owner Admin Site Visits')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin/site-visits')
export class AdminSiteVisitsController {
  constructor(private readonly siteVisitsService: SiteVisitsService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @Get()
  @ApiOperation({ summary: 'List all site visit requests (OWNER_ADMIN only)' })
  async listAll(@Query() query: SiteVisitQueryDto) {
    return this.siteVisitsService.listAdminVisits(query);
  }

  @UseGuards(CsrfGuard)
  @Patch(':id')
  @ApiOperation({
    summary:
      'Confirm, reschedule, complete, or cancel a site visit (prevents double-booking)',
  })
  async update(
    @Param('id') id: string,
    @Body() dto: AdminUpdateSiteVisitDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.siteVisitsService.adminUpdateVisit(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }
}

