import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssessmentRosterQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 100,
    default: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 100;

  @ApiPropertyOptional({
    description: 'Opaque student cursor returned by the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

class AssessmentRosterStudentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  admission_number?: string;

  @ApiPropertyOptional()
  marks?: number;

  @ApiPropertyOptional()
  grade?: string;
}

export class AssessmentRosterResponseDto {
  @ApiProperty({ type: [AssessmentRosterStudentDto] })
  students!: AssessmentRosterStudentDto[];

  @ApiProperty()
  hasMore!: boolean;

  @ApiPropertyOptional({
    description: 'Cursor for the next page, or null on the final page',
    format: 'uuid',
    nullable: true,
    type: String,
  })
  nextCursor?: string | null;
}
