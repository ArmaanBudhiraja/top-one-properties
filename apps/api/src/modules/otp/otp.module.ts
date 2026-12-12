import { Module } from '@nestjs/common';
import {
  CompositeOtpDeliveryAdapter,
  LocalDevOtpDeliveryAdapter,
  OTP_DELIVERY_ADAPTER,
} from './otp-delivery.adapter';
import { OtpService } from './otp.service';
import { ResendEmailOtpAdapter } from './resend-otp.adapter';

@Module({
  providers: [
    LocalDevOtpDeliveryAdapter,
    ResendEmailOtpAdapter,
    CompositeOtpDeliveryAdapter,
    {
      provide: OTP_DELIVERY_ADAPTER,
      useExisting: CompositeOtpDeliveryAdapter,
    },
    OtpService,
  ],
  exports: [
    OtpService,
    LocalDevOtpDeliveryAdapter,
    ResendEmailOtpAdapter,
    CompositeOtpDeliveryAdapter,
  ],
})
export class OtpModule {}

