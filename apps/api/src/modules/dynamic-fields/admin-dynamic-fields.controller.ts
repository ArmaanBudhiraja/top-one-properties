import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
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
import { AssignPropertyFieldsDto } from './dto/assign-property-fields.dto';
import {
  CreateFieldDefinitionDto,
  UpdateFieldDefinitionDto,
} from './dto/field-definition.dto';
import { DynamicFieldsService } from './dynamic-fields.service';

@ApiTags('Owner Admin Dynamic Fields')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@Controller('admin')
export class AdminDynamicFieldsController {
  constructor(private readonly dynamicFieldsService: DynamicFieldsService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @Get('dynamic-fields')
  @ApiOperation({ summary: 'List dynamic property field definitions' })
  async listDefinitions(
    @Query('includeInactive') includeInactive?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.dynamicFieldsService.listDefinitions({
      includeInactive: includeInactive === 'true',
      categoryId,
    });
  }

  @UseGuards(CsrfGuard)
  @Post('dynamic-fields')
  @ApiOperation({ summary: 'Create a dynamic property field definition' })
  async createDefinition(
    @Body() dto: CreateFieldDefinitionDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.dynamicFieldsService.createDefinition(
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Patch('dynamic-fields/:id')
  @ApiOperation({ summary: 'Update a dynamic property field definition' })
  async updateDefinition(
    @Param('id') id: string,
    @Body() dto: UpdateFieldDefinitionDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.dynamicFieldsService.updateDefinition(
      id,
      dto,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Post('dynamic-fields/:id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Deactivate a dynamic field definition while preserving existing property values',
  })
  async deactivateDefinition(
    @Param('id') id: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.dynamicFieldsService.deactivateDefinition(
      id,
      owner.userId,
      this.getMeta(req),
    );
  }

  @UseGuards(CsrfGuard)
  @Put('properties/:propertyId/fields')
  @ApiOperation({
    summary: 'Assign or update dynamic field values for a property',
  })
  async assignPropertyValues(
    @Param('propertyId') propertyId: string,
    @Body() dto: AssignPropertyFieldsDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.dynamicFieldsService.assignPropertyValues(
      propertyId,
      dto.values,
      owner.userId,
      this.getMeta(req),
    );
  }
}

