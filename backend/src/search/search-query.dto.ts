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
import { queryInt } from '../common/dto/query-int.transform';
import { STUDENT_STATUSES } from '../students/dto/update-student-status.dto';

/** SEC-049: never coerce array/object input or partially parse numeric strings. */
export class SearchQueryDto {
  @ApiProperty({ description: 'Search text', maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  q!: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class StudentSearchQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 0, maximum: 2147483647 })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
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
