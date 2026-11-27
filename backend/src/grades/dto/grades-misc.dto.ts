import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsNotEmpty,
  IsArray,
  ValidateNested,
  IsNumber,
  IsUUID,
  Min,
  Max,
  ArrayMinSize,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ApproveGradeDto {
  @ApiProperty({ description: 'Whether to approve or reject' })
  @IsBoolean()
  approved!: boolean;

  @ApiPropertyOptional({ description: 'Reviewer notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class VoidAssessmentDto {
  @ApiProperty({
    description: 'Reason for rejecting/voiding the assessment',
    maxLength: 2000,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(2000)
  reason!: string;
}

export class GradeEntryDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  student_id!: string;

  // Lower bound (no negatives) and a generous absolute ceiling enforced here;
  // the per-assessment ceiling (score <= assessment.max_marks) is validated in
  // importGrades(), mirroring grades-crud.service.ts and the save-grades path.
  @ApiProperty({ description: 'Score obtained', example: 85 })
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  @Max(1000)
  score!: number;
}

export class BulkGradeEntryDto {
  @ApiProperty({
    description: 'Array of grade entries (max 100)',
    type: [GradeEntryDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => GradeEntryDto)
  grades!: GradeEntryDto[];
}
