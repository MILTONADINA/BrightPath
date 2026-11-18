import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  EMPLOYMENT_COMPLAINT_CATEGORIES,
  type EmploymentComplaintCategory,
} from '../employment-complaint.rules';

/** File one protected complaint; a replay of the same intent returns the same case (FR-003). */
export class CreateEmploymentComplaintDto {
  @ApiProperty({
    description:
      'Client-generated intake intent id; a replay returns the same case',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_COMPLAINT_CATEGORIES })
  @IsIn(EMPLOYMENT_COMPLAINT_CATEGORIES)
  category!: EmploymentComplaintCategory;

  @ApiProperty({
    description:
      'Opaque reference to the allegation record held elsewhere. Allegation text is never accepted.',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  allegation_ref!: string;
}

/** Supervisor list query; at most 100 items per page (backend API rules). */
export class ListEmploymentComplaintsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset?: number;
}
