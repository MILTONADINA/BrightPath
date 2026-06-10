import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GradeScaleItemDto {
  @ApiProperty({ description: 'Grade label (e.g. A, B+, Fail)' })
  @IsString()
  @MaxLength(20)
  grade!: string;

  @ApiProperty({ description: 'Minimum score for this grade band' })
  @IsNumber()
  min_score!: number;

  @ApiProperty({ description: 'Maximum score for this grade band' })
  @IsNumber()
  max_score!: number;

  @ApiProperty({ description: 'Points awarded for this grade' })
  @IsNumber()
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
  @ApiProperty({ type: [GradeScaleItemDto], description: 'Grade scale bands' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeScaleItemDto)
  settings!: GradeScaleItemDto[];
}
