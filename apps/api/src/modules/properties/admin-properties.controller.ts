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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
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
import { CreatePropertyDto } from './dto/create-property.dto';
import { AdminPropertyQueryDto } from './dto/property-query.dto';
import {
  UpdateAvailabilityDto,
  UpdatePropertyDto,
} from './dto/update-property.dto';
import { PropertiesService } from './properties.service';

@ApiTags('Owner Admin Properties')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin/properties')
export class AdminPropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @UseGuards(CsrfGuard)
  @Post()
  @ApiOperation({ summary: 'Create a new property listing (OWNER_ADMIN only)' })
  @ApiResponse({ status: 201, description: 'Property created.' })
  async create(
    @Body() dto: CreatePropertyDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.createProperty(
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @Get()
  @ApiOperation({
    summary: 'List all properties including drafts & archived (OWNER_ADMIN only)',
  })
  async list(@Query() query: AdminPropertyQueryDto) {
    return this.propertiesService.listAdminProperties(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full property details by ID (OWNER_ADMIN only)' })
  async getById(@Param('id') id: string) {
    return this.propertiesService.getAdminById(id);
  }

  @UseGuards(CsrfGuard)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a property listing (OWNER_ADMIN only)' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePropertyDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.updateProperty(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a property listing (OWNER_ADMIN only)' })
  async publish(
    @Param('id') id: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.publishProperty(
      id,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unpublish a property listing back to DRAFT (OWNER_ADMIN only)' })
  async unpublish(
    @Param('id') id: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.unpublishProperty(
      id,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a property listing (OWNER_ADMIN only)' })
  async archive(
    @Param('id') id: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.archiveProperty(
      id,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Patch(':id/availability')
  @ApiOperation({
    summary:
      'Update property availability status independently of publication status',
  })
  async updateAvailability(
    @Param('id') id: string,
    @Body() dto: UpdateAvailabilityDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.updateAvailability(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete/archive property (OWNER_ADMIN only)' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.propertiesService.softDeleteProperty(
      id,
      owner.userId,
      this.getMeta(req),
    );
  }
}

