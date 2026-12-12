import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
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
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import { ContentService } from './content.service';
import {
  CreateTestimonialDto,
  UpdateCmsSectionDto,
  UpdateTestimonialDto,
} from './dto/admin.dto';

@ApiTags('Public Website Content')
@Public()
@Controller('content')
export class PublicContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get('public')
  @ApiOperation({
    summary: 'Get published CMS website sections and published customer testimonials',
  })
  async getPublicContent() {
    return this.contentService.getPublicContent();
  }
}

@ApiTags('Owner Admin Content & Settings')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin')
export class AdminContentController {
  constructor(private readonly contentService: ContentService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @Get('content')
  @ApiOperation({ summary: 'List all CMS content sections including unpublished drafts' })
  async listSections() {
    return this.contentService.listAdminSections();
  }

  @UseGuards(CsrfGuard)
  @Put('content/:sectionKey')
  @ApiOperation({ summary: 'Update a CMS content or business settings section' })
  async updateSection(
    @Param('sectionKey') sectionKey: string,
    @Body() dto: UpdateCmsSectionDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.contentService.updateCmsSection(
      sectionKey,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @Get('testimonials')
  @ApiOperation({ summary: 'List all testimonials for owner management' })
  async listTestimonials() {
    return this.contentService.listAdminTestimonials();
  }

  @UseGuards(CsrfGuard)
  @Post('testimonials')
  @ApiOperation({ summary: 'Create a testimonial entry' })
  async createTestimonial(
    @Body() dto: CreateTestimonialDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.contentService.createTestimonial(
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Patch('testimonials/:id')
  @ApiOperation({ summary: 'Update or publish/unpublish a testimonial' })
  async updateTestimonial(
    @Param('id') id: string,
    @Body() dto: UpdateTestimonialDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.contentService.updateTestimonial(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Delete('testimonials/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a testimonial entry' })
  async deleteTestimonial(
    @Param('id') id: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.contentService.deleteTestimonial(
      id,
      owner.userId,
      this.getMeta(req),
    );
  }
}

