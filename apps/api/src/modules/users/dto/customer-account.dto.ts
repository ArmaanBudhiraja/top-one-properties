import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export enum ContactChangeType {
  EMAIL = 'EMAIL',
  PHONE = 'PHONE',
}

export class InitiateContactChangeDto {
  @ApiProperty({ enum: ContactChangeType, example: ContactChangeType.EMAIL })
  @IsEnum(ContactChangeType)
  type!: ContactChangeType;

  @ApiProperty({ example: 'new.email@example.com' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  value!: string;

  @ApiProperty({ description: 'Current password required before changing contact details' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  currentPassword!: string;
}

export class VerifyContactChangeDto {
  @ApiProperty({ description: 'Challenge token returned by contact-change/initiate' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  challengeToken!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit code.' })
  otp!: string;
}

export class DeleteAccountDto {
  @ApiProperty({ description: 'Current password to confirm account deletion' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  currentPassword!: string;

  @ApiProperty({ example: 'DELETE', description: 'Must equal DELETE to confirm' })
  @IsString()
  @MinLength(6)
  @MaxLength(32)
  confirmationText!: string;

  @ApiPropertyOptional({ example: 'No longer looking for property in Ambala' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

