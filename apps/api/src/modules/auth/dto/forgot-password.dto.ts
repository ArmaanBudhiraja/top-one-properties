import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OtpChannel } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'aarav.sharma@example.com' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  identifier!: string;

  @ApiPropertyOptional({ enum: OtpChannel })
  @IsOptional()
  @IsEnum(OtpChannel)
  otpChannel?: OtpChannel;
}

