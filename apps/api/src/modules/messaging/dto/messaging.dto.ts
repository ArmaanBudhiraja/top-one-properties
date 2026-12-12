import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateConversationDto {
  @ApiPropertyOptional({
    description: 'Published property ID to link conversation to',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  propertyId?: string;

  @ApiPropertyOptional({
    description: 'Enquiry ID to link conversation to',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  enquiryId?: string;

  @ApiPropertyOptional({
    description: 'Customer user ID (OWNER_ADMIN only)',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  customerId?: string;
}

export class SendMessageDto {
  @ApiProperty({ example: 'Hello, is Sunday 11 AM available for a visit?' })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;
}

export class MessagesQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

