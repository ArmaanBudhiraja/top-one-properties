import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsNotEmpty,
  IsString,
  ValidateNested,
} from 'class-validator';

export class PropertyFieldValueInputDto {
  @ApiProperty({ description: 'PropertyFieldDefinition ID' })
  @IsString()
  @IsNotEmpty()
  fieldDefinitionId!: string;

  @ApiProperty({
    description: 'Typed value matching the definition fieldType',
    example: 4,
  })
  @IsDefined()
  value!: unknown;
}

export class AssignPropertyFieldsDto {
  @ApiProperty({ type: [PropertyFieldValueInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PropertyFieldValueInputDto)
  values!: PropertyFieldValueInputDto[];
}

