import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnquiryStatus, PreferredContactMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateEnquiryDto {
  @ApiPropertyOptional({
    description: 'Published property ID (omit for general consultation enquiry)',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  propertyId?: string;

  @ApiProperty({ example: 'Interested in Sector 7 Corner Kothi' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(160)
  subject!: string;

  @ApiProperty({
    example: 'Please share registry status and availability for a viewing this week.',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(2000)
  message!: string;

  @ApiPropertyOptional({
    enum: PreferredContactMethod,
    default: PreferredContactMethod.PHONE,
  })
  @IsOptional()
  @IsEnum(PreferredContactMethod)
  preferredContactMethod?: PreferredContactMethod;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contactPhone?: string;

  @ApiPropertyOptional({ example: 'customer@example.com' })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  contactEmail?: string;
}

export class UpdateEnquiryStatusDto {
  @ApiProperty({ enum: EnquiryStatus })
  @IsEnum(EnquiryStatus)
  status!: EnquiryStatus;

  @ApiPropertyOptional({
    example: 'We have reviewed your request and will call you at 4 PM today.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  ownerResponse?: string;
}

export class UpdateEnquiryNotesDto {
  @ApiProperty({
    example: 'Client budget confirmed around 2.3 Cr; follow up Thursday.',
  })
  @IsString()
  @MaxLength(3000)
  internalNotes!: string;
}

export class EnquiryQueryDto {
  @ApiPropertyOptional({ enum: EnquiryStatus })
  @IsOptional()
  @IsEnum(EnquiryStatus)
  status?: EnquiryStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 15 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

