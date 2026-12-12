import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { BUSINESS_INFO } from '@top-one/shared';
import { Public } from '../modules/auth/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('System')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Check API and PostgreSQL database health' })
  @ApiResponse({ status: 200, description: 'Service and database healthy.' })
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      service: 'top-one-properties-api',
      business: BUSINESS_INFO.name,
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }
}
