import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminDynamicFieldsController } from './admin-dynamic-fields.controller';
import { DynamicFieldsService } from './dynamic-fields.service';

@Module({
  imports: [AuthModule],
  controllers: [AdminDynamicFieldsController],
  providers: [DynamicFieldsService],
  exports: [DynamicFieldsService],
})
export class DynamicFieldsModule {}

