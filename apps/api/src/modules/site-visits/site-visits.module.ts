import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminSiteVisitsController } from './admin-site-visits.controller';
import { SiteVisitsController } from './site-visits.controller';
import { SiteVisitsService } from './site-visits.service';

@Module({
  imports: [AuthModule],
  controllers: [SiteVisitsController, AdminSiteVisitsController],
  providers: [SiteVisitsService],
  exports: [SiteVisitsService],
})
export class SiteVisitsModule {}

