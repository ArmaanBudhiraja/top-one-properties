import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminBusinessController } from './admin-business.controller';
import { AdminCustomersService } from './admin-customers.service';
import { AdminOverviewService } from './admin-overview.service';
import { AdminSecurityController } from './admin-security.controller';
import {
  AdminContentController,
  PublicContentController,
} from './content.controller';
import { ContentService } from './content.service';

@Module({
  imports: [AuthModule],
  controllers: [
    AdminSecurityController,
    AdminBusinessController,
    AdminContentController,
    PublicContentController,
  ],
  providers: [AdminOverviewService, AdminCustomersService, ContentService],
  exports: [AdminOverviewService, AdminCustomersService, ContentService],
})
export class AdminModule {}
