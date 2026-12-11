import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { STUDENT_STATUSES } from '../students/dto/update-student-status.dto';

/** Preserve numeric wire spellings; validators enforce the integer value and bounds. */
function searchQueryNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || value.trim() === '') return Number.NaN;
  return Number(value);
}

/** SEC-049: never coerce array/object input or partially parse numeric strings. */
export class SearchQueryDto {
  @ApiProperty({ description: 'Search text', maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  q!: string;

  @ApiPropertyOptional({
    type: Number,
    description:
      'Integer-valued limit from 1 to 100; decimal and exponential numeric forms are accepted',
  })
  @IsOptional()
  @Transform(({ value }) => searchQueryNumber(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class StudentSearchQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({
    type: Number,
    description:
      'Integer-valued offset from 0 to 2147483647; decimal and exponential numeric forms are accepted',
  })
  @IsOptional()
  @Transform(({ value }) => searchQueryNumber(value))
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset?: number;

  @ApiPropertyOptional({ enum: STUDENT_STATUSES })
  @IsOptional()
  @IsString()
  @IsIn(STUDENT_STATUSES)
  status?: string;
}
