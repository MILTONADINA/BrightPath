import {
  IsNotEmpty,
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateClassDto {
  @ApiProperty({
    description: 'Class name',
    maxLength: 89,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(89)
  name!: string;

  @ApiPropertyOptional({ description: 'Class code', maxLength: 48 })
  @IsOptional()
  @IsString()
  @MaxLength(48)
  code?: string;

  @ApiProperty({ description: 'Organization identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Academic year identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ description: 'Grade level identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  grade_level_id!: string;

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
  @Max(100000)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Room number' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room_number?: string;
}
