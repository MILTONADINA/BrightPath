import {
  IsArray,
  ValidateNested,
  IsString,
  IsUUID,
  IsNumber,
  IsOptional,
  Min,
  Max,
  MaxLength,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Qualified so Swagger keeps marks/grade for teacher bulk saves instead of the
// grades import DTO's score-only entry schema.
export class TeacherGradeEntryDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  // Lower bound (no negatives) and a generous absolute ceiling enforced here;
  // the per-assessment ceiling (marks <= assessment.max_marks) is validated in
  // the service, mirroring the single-create path in grades-crud.service.ts.
  @ApiProperty({ description: 'Marks scored' })
  @IsNumber()
  @Min(0)
  @Max(1000)
  marks!: number;

  @ApiPropertyOptional({ description: 'Letter grade (e.g. A, B+)' })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  grade?: string;
}

export class SaveGradesDto {
  @ApiProperty({
    description: 'List of student grade entries (max 100)',
    type: [TeacherGradeEntryDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TeacherGradeEntryDto)
  grades!: TeacherGradeEntryDto[];
}
