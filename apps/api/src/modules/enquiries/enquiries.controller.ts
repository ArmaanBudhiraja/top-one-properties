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
import { CreateEnquiryDto, EnquiryQueryDto } from './dto/enquiry.dto';
import { EnquiriesService } from './enquiries.service';

@ApiTags('Customer Enquiries')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Controller('enquiries')
export class EnquiriesController {
  constructor(private readonly enquiriesService: EnquiriesService) {}

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    };
  }

  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: process.env.NODE_ENV === 'test' ? 200 : 10, ttl: 60000 } })
  @Post()
  @ApiOperation({ summary: 'Submit a new property or general enquiry' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEnquiryDto,
    @Req() req: Request,
  ) {
    return this.enquiriesService.createEnquiry(
      user.userId,
      dto,
      this.getMeta(req),
    );
  }

  @Get()
  @ApiOperation({ summary: 'List authenticated customer enquiries' })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: EnquiryQueryDto,
  ) {
    return this.enquiriesService.listCustomerEnquiries(user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details for an enquiry owned by current customer' })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.enquiriesService.getCustomerEnquiry(user.userId, id);
  }

  @UseGuards(CsrfGuard)
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an enquiry owned by current customer' })
  async cancelMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.enquiriesService.cancelCustomerEnquiry(
      user.userId,
      id,
      this.getMeta(req),
    );
  }
}

