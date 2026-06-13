import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GradeScaleItemDto {
  @ApiProperty({ description: 'Grade label (e.g. A, B+, Fail)' })
  @IsString()
  @MaxLength(20)
  grade!: string;

  @ApiProperty({ description: 'Minimum score for this grade band (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  min_score!: number;

  @ApiProperty({ description: 'Maximum score for this grade band (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  max_score!: number;

  @ApiProperty({ description: 'Points awarded for this grade' })
  @IsNumber()
  @Min(0)
  @Max(100)
  points!: number;

  @ApiPropertyOptional({ description: 'Description of the grade band' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ description: 'Whether the band is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class SaveScaleSettingsDto {
  @ApiProperty({
    type: [GradeScaleItemDto],
    description: 'Grade scale bands (max 100)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => GradeScaleItemDto)
  settings!: GradeScaleItemDto[];
}
