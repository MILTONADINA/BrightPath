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
} from 'class-validator';
import { Type } from 'class-transformer';

export class ApproveGradeDto {
  @ApiProperty({ description: 'Whether to approve or reject' })
  @IsBoolean()
  approved!: boolean;

  @ApiPropertyOptional({ description: 'Reviewer notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class VoidAssessmentDto {
  @ApiProperty({ description: 'Reason for rejecting/voiding the assessment' })
  @IsNotEmpty()
  @IsString()
  reason!: string;
}

export class GradeEntryDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Score obtained', example: 85 })
  @IsNotEmpty()
  @IsNumber()
  score!: number;
}

export class BulkGradeEntryDto {
  @ApiProperty({ description: 'Array of grade entries', type: [GradeEntryDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeEntryDto)
  grades!: GradeEntryDto[];
}
