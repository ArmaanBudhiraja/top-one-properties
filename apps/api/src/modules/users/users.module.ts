import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EnquiriesModule } from '../enquiries/enquiries.module';
import { OtpModule } from '../otp/otp.module';
import { PropertiesModule } from '../properties/properties.module';
import { SiteVisitsModule } from '../site-visits/site-visits.module';
import { CustomerDashboardController } from './customer-dashboard.controller';
import { CustomerDashboardService } from './customer-dashboard.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    AuthModule,
    OtpModule,
    PropertiesModule,
    EnquiriesModule,
    SiteVisitsModule,
  ],
  controllers: [UsersController, CustomerDashboardController],
  providers: [UsersService, CustomerDashboardService],
  exports: [UsersService, CustomerDashboardService],
})
export class UsersModule {}

