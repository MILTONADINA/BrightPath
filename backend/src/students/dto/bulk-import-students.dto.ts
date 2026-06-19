import {
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { CreateStudentDto } from './create-student.dto';

/**
 * Array bulk-import payload. Each element is validated as a CreateStudentDto so
 * the global ValidationPipe enforces per-field constraints (the import service
 * casts each element to CreateStudentDto and calls create()). The array is
 * hard-capped so a single request cannot spawn an unbounded sequence of
 * per-element transactions (memory/DB DoS).
 */
export class BulkImportStudentsDto {
  @ApiProperty({
    description: 'Array of student records to import (max 100)',
    type: [CreateStudentDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateStudentDto)
  students!: CreateStudentDto[];
}
