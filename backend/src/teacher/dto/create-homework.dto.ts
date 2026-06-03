import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHomeworkDto {
  @ApiProperty({ description: 'Homework title' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ description: 'Homework description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Class ID this homework is assigned to' })
  @IsString()
  class_id!: string;

  @ApiProperty({ description: 'Subject ID this homework belongs to' })
  @IsString()
  subject_id!: string;

  @ApiPropertyOptional({ description: 'Due date (ISO 8601)' })
  @IsOptional()
  @IsString()
  due_date?: string;
}
