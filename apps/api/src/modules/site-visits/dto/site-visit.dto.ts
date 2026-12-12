import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SiteVisitStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateSiteVisitDto {
  @ApiProperty({ description: 'Published property ID' })
  @IsString()
  @IsNotEmpty()
  propertyId!: string;

  @ApiPropertyOptional({ description: 'Optional related enquiry ID' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  enquiryId?: string;

  @ApiProperty({
    example: '2026-12-20T05:30:00.000Z',
    description: 'UTC ISO timestamp for requested visit date (must be in the future)',
  })
  @IsDateString()
  preferredDate!: string;

  @ApiProperty({ example: '11:00 AM - 12:30 PM' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  preferredTimeSlot!: string;

  @ApiPropertyOptional({ example: 'Would like to inspect the terrace and parking area.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customerMessage?: string;
}

export class RescheduleSiteVisitDto {
  @ApiProperty({ example: '2026-12-22T06:00:00.000Z' })
  @IsDateString()
  preferredDate!: string;

  @ApiProperty({ example: '04:00 PM - 05:00 PM' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  preferredTimeSlot!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customerMessage?: string;
}

export class AdminUpdateSiteVisitDto {
  @ApiProperty({
    enum: [
      SiteVisitStatus.CONFIRMED,
      SiteVisitStatus.RESCHEDULE_REQUESTED,
      SiteVisitStatus.COMPLETED,
      SiteVisitStatus.CANCELLED,
    ],
  })
  @IsEnum(SiteVisitStatus)
  status!: SiteVisitStatus;

  @ApiPropertyOptional({
    example: '2026-12-20T06:00:00.000Z',
    description: 'Confirmed UTC ISO timestamp',
  })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @ApiPropertyOptional({
    example: 'Confirmed for 11:30 AM IST. Deepak Budhiraja will meet you at the main gate.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  ownerResponse?: string;
}

export class SiteVisitQueryDto {
  @ApiPropertyOptional({ enum: SiteVisitStatus })
  @IsOptional()
  @IsEnum(SiteVisitStatus)
  status?: SiteVisitStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  propertyId?: string;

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

