import {
  IsArray,
  ValidateNested,
  IsString,
  IsNumber,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GradeEntryDto {
  @ApiProperty({ description: 'Student ID' })
  @IsString()
  student_id!: string;

  @ApiProperty({ description: 'Marks scored' })
  @IsNumber()
  marks!: number;

  @ApiPropertyOptional({ description: 'Letter grade (e.g. A, B+)' })
  @IsOptional()
  @IsString()
  grade?: string;
}

export class SaveGradesDto {
  @ApiProperty({
    description: 'List of student grade entries',
    type: [GradeEntryDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeEntryDto)
  grades!: GradeEntryDto[];
}
