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
  EnquiryQueryDto,
  UpdateEnquiryNotesDto,
  UpdateEnquiryStatusDto,
} from './dto/enquiry.dto';
import { EnquiriesService } from './enquiries.service';

@ApiTags('Owner Admin Enquiries')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin/enquiries')
export class AdminEnquiriesController {
  constructor(private readonly enquiriesService: EnquiriesService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @Get()
  @ApiOperation({ summary: 'List all customer enquiries (OWNER_ADMIN only)' })
  async listAll(@Query() query: EnquiryQueryDto) {
    return this.enquiriesService.listAdminEnquiries(query);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'View full enquiry details, private notes, and audit history (OWNER_ADMIN only)',
  })
  async getOne(@Param('id') id: string) {
    return this.enquiriesService.getAdminEnquiry(id);
  }

  @UseGuards(CsrfGuard)
  @Patch(':id/status')
  @ApiOperation({
    summary: 'Update enquiry status and optional customer-facing response',
  })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateEnquiryStatusDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.enquiriesService.updateEnquiryStatus(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Patch(':id/notes')
  @ApiOperation({ summary: 'Update private owner-only internal notes' })
  async updateNotes(
    @Param('id') id: string,
    @Body() dto: UpdateEnquiryNotesDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.enquiriesService.updateInternalNotes(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }
}

