import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum GradingSystemType {
  PERCENTAGE = 'percentage',
  LETTER = 'letter',
  POINTS = 'points',
}

export class GradingSystemDto {
  @ApiProperty({
    description: 'Type of grading system',
    enum: GradingSystemType,
  })
  @IsEnum(GradingSystemType)
  @IsNotEmpty()
  system_type!: GradingSystemType;

  @ApiPropertyOptional({
    description: 'Whether this system is active',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this is the default grading system',
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  is_default?: boolean;
}

export class SetupGradingSystemsDto {
  @ApiProperty({
    description: 'Array of grading systems to configure (max 50)',
    type: [GradingSystemDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => GradingSystemDto)
  grading_systems!: GradingSystemDto[];
}
