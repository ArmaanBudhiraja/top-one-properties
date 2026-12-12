import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import { CustomerDashboardService } from './customer-dashboard.service';

@ApiTags('Customer Dashboard')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Controller('users/me')
export class CustomerDashboardController {
  constructor(
    private readonly dashboardService: CustomerDashboardService,
  ) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get authenticated customer dashboard overview and counts' })
  @ApiResponse({ status: 200, description: 'Dashboard overview returned.' })
  async getDashboardOverview(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getOverview(user.userId, user.role);
  }

  @Get('saved-properties/ids')
  @ApiOperation({ summary: 'Get saved property IDs for authenticated customer' })
  async getSavedIds(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.listSavedPropertyIds(user.userId);
  }

  @Get('saved-properties')
  @ApiOperation({ summary: 'List saved properties for authenticated customer' })
  async listSaved(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.listSavedProperties(user.userId);
  }

  @UseGuards(CsrfGuard)
  @Post('saved-properties/:propertyId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save a published property to customer favourites' })
  async saveProperty(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.dashboardService.saveProperty(user.userId, propertyId);
  }

  @UseGuards(CsrfGuard)
  @Delete('saved-properties/:propertyId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a property from customer favourites' })
  async unsaveProperty(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.dashboardService.unsaveProperty(user.userId, propertyId);
  }

  @Get('recently-viewed')
  @ApiOperation({ summary: 'List recently viewed properties for authenticated customer' })
  async listRecentlyViewed(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.listRecentlyViewed(user.userId);
  }

  @UseGuards(CsrfGuard)
  @Post('recently-viewed/:propertyId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record a published property view for authenticated customer' })
  async recordRecentlyViewed(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.dashboardService.recordRecentlyViewed(user.userId, propertyId);
  }

  @UseGuards(CsrfGuard)
  @Delete('recently-viewed')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear viewing history for authenticated customer' })
  async clearRecentlyViewed(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.clearRecentlyViewed(user.userId);
  }

  @UseGuards(CsrfGuard)
  @Delete('recently-viewed/:propertyId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove one entry from recently viewed history' })
  async removeRecentlyViewed(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.dashboardService.removeRecentlyViewed(user.userId, propertyId);
  }
}

