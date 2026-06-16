import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHomeworkDto {
  @ApiProperty({ description: 'Homework title', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    description: 'Homework description',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiProperty({
    description: 'Class ID this homework is assigned to',
    format: 'uuid',
  })
  @IsUUID()
  class_id!: string;

  @ApiProperty({
    description: 'Subject ID this homework belongs to',
    format: 'uuid',
  })
  @IsUUID()
  subject_id!: string;

  @ApiPropertyOptional({ description: 'Due date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  due_date?: string;
}
