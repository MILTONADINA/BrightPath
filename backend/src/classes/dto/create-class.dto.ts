import {
  IsNotEmpty,
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateClassDto {
  @ApiProperty({ description: 'Class name' })
  @IsNotEmpty()
  @IsString()
  name!: string;

  @ApiPropertyOptional({ description: 'Class code' })
  @IsOptional()
  @IsString()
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
  capacity?: number;

  @ApiPropertyOptional({ description: 'Room number' })
  @IsOptional()
  @IsString()
  room_number?: string;
}
