import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsInt,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

export class UpdateClassDto {
  @ApiPropertyOptional({ description: 'Class name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Class code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({
    description: 'Academic year identifier',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({
    description: 'Grade level identifier',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @ApiPropertyOptional({
    description: 'Class teacher identifier',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_teacher_id?: string;

  @ApiPropertyOptional({ description: 'Maximum student capacity', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: classes.capacity is int4; mirror the
  // create-side domain cap so PATCH cannot remain the overflow back door.
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Room number', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room_number?: string;
}

export class CreateGradeLevelDto {
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  // name/code/level/education_level are NOT-NULL columns on grade_levels — a
  // missing value must 400 at the ValidationPipe, not 500 in Prisma (mirrors
  // the canonical academic/dto CreateGradeLevelDto). PATCH stays optional below.
  @ApiProperty({ description: 'Grade level name', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ description: 'Grade level code', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code!: string;

  @ApiProperty({ description: 'Numeric level' })
  @IsInt()
  @Min(0)
  // Same grade_levels.level column as the canonical academic DTO (0..20).
  @Max(20)
  level!: number;

  @ApiProperty({ description: 'Education level', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  education_level!: string;
}

export class UpdateGradeLevelDto {
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Grade level name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Grade level code', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;

  @ApiPropertyOptional({ description: 'Numeric level' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  level?: number;

  @ApiPropertyOptional({ description: 'Education level', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  education_level?: string;
}
