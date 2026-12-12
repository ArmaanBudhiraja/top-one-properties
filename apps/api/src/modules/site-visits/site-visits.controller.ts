import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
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
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import {
  CreateSiteVisitDto,
  RescheduleSiteVisitDto,
  SiteVisitQueryDto,
} from './dto/site-visit.dto';
import { SiteVisitsService } from './site-visits.service';

@ApiTags('Customer Site Visits')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Controller('site-visits')
export class SiteVisitsController {
  constructor(private readonly siteVisitsService: SiteVisitsService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: process.env.NODE_ENV === 'test' ? 200 : 10, ttl: 60000 } })
  @Post()
  @ApiOperation({ summary: 'Request a property site visit' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSiteVisitDto,
    @Req() req: Request,
  ) {
    return this.siteVisitsService.requestVisit(
      user.userId,
      dto,
      this.getMeta(req),
    );
  }

  @Get()
  @ApiOperation({ summary: 'List authenticated customer site visit requests' })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SiteVisitQueryDto,
  ) {
    return this.siteVisitsService.listCustomerVisits(user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a site visit owned by current customer' })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.siteVisitsService.getCustomerVisit(user.userId, id);
  }

  @UseGuards(CsrfGuard)
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a customer site visit request' })
  async cancelMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.siteVisitsService.cancelCustomerVisit(
      user.userId,
      id,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Post(':id/reschedule-request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request rescheduling of a site visit' })
  async rescheduleRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RescheduleSiteVisitDto,
    @Req() req: Request,
  ) {
    return this.siteVisitsService.requestReschedule(
      user.userId,
      id,
      dto,
      this.getMeta(req),
    );
  }
}

