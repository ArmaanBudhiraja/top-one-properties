import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsController } from './notifications.controller';
import {
  NoopEmailNotificationAdapter,
  NotificationsService,
} from './notifications.service';

@Global()
@Module({
  imports: [AuthModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NoopEmailNotificationAdapter],
  exports: [NotificationsService, NoopEmailNotificationAdapter],
})
export class NotificationsModule {}

