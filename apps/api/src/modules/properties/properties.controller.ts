import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { PropertyQueryDto } from './dto/property-query.dto';
import { PropertiesService } from './properties.service';

@ApiTags('Public Properties')
@Public()
@Controller()
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Get('property-categories')
  @ApiOperation({ summary: 'List active property categories with published counts' })
  @ApiResponse({ status: 200, description: 'Categories returned.' })
  async listCategories() {
    return this.propertiesService.listActiveCategories();
  }

  @Get('properties/featured')
  @ApiOperation({ summary: 'List published featured properties' })
  @ApiResponse({ status: 200, description: 'Featured properties returned.' })
  async listFeatured() {
    return this.propertiesService.listPublicFeatured();
  }

  @Get('properties')
  @ApiOperation({
    summary:
      'Search, filter, sort, and paginate published properties (respects price/location visibility)',
  })
  @ApiResponse({ status: 200, description: 'Paginated published properties.' })
  @ApiResponse({ status: 400, description: 'Invalid filter query parameter.' })
  async listProperties(@Query() query: PropertyQueryDto) {
    return this.propertiesService.listPublicProperties(query);
  }

  @Get('properties/:slug')
  @ApiOperation({
    summary:
      'Get single published property details by slug (draft/archived return 404)',
  })
  @ApiResponse({ status: 200, description: 'Published property details.' })
  @ApiResponse({ status: 404, description: 'Property not found.' })
  async getBySlug(@Param('slug') slug: string) {
    return this.propertiesService.getPublicBySlug(slug);
  }
}

