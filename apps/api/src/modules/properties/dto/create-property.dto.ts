import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AreaUnit,
  AvailabilityStatus,
  ListingType,
  PublicationStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreatePropertyDto {
  @ApiProperty({ example: 'Corner Independent Kothi in Sector 8' })
  @IsString()
  @IsNotEmpty()
  @MinLength(4)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional({
    example: 'corner-independent-kothi-sector-8-ambala',
    description: 'Auto-generated from title if omitted',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase URL-friendly hyphenated text.',
  })
  @MaxLength(180)
  slug?: string;

  @ApiPropertyOptional({ example: 'TOP-AMB-201' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  propertyCode?: string;

  @ApiProperty({ example: 'Spacious family home near park and main sector market.' })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(5000)
  description!: string;

  @ApiProperty({ description: 'PropertyCategory ID' })
  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @ApiProperty({ enum: ListingType })
  @IsEnum(ListingType)
  listingType!: ListingType;

  @ApiPropertyOptional({ example: 18500000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price?: number | null;

  @ApiPropertyOptional({ default: 'INR' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  priceNegotiable?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  showPrice?: boolean;

  @ApiPropertyOptional({ default: 'Ambala City' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({ default: 'Haryana' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  state?: string;

  @ApiPropertyOptional({ default: 'India' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @ApiProperty({ example: 'Sector 8' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  locality!: string;

  @ApiPropertyOptional({ example: 'Sector 8 Residential Belt, Ambala City' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  approximateAreaLabel?: string;

  @ApiPropertyOptional({ example: 'House 42, Lane 1, Sector 8, Ambala City' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  addressLine?: string;

  @ApiPropertyOptional({ example: 30.3782 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({ example: 76.7767 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  showExactLocation?: boolean;

  @ApiProperty({ example: 250 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  areaValue!: number;

  @ApiProperty({ enum: AreaUnit, default: AreaUnit.SQ_YD })
  @IsEnum(AreaUnit)
  areaUnit!: AreaUnit;

  @ApiPropertyOptional({ type: [String], example: ['Modular Kitchen', 'Car Porch'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @ApiPropertyOptional({ enum: AvailabilityStatus, default: AvailabilityStatus.AVAILABLE })
  @IsOptional()
  @IsEnum(AvailabilityStatus)
  availabilityStatus?: AvailabilityStatus;

  @ApiPropertyOptional({ enum: PublicationStatus, default: PublicationStatus.DRAFT })
  @IsOptional()
  @IsEnum(PublicationStatus)
  publicationStatus?: PublicationStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  seoTitle?: string | null;

  @ApiPropertyOptional({ maxLength: 320 })
  @IsOptional()
  @IsString()
  @MaxLength(320)
  seoDescription?: string | null;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contactPhone?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactEmail?: string | null;
}

