import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OtpChannel } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'aarav.sharma@example.com',
    description: 'Registered email address or Indian phone number',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  identifier!: string;

  @ApiProperty({ example: 'StrongPass@2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ enum: OtpChannel })
  @IsOptional()
  @IsEnum(OtpChannel)
  otpChannel?: OtpChannel;
}

