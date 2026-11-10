import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * FR-007 / BP-BLUEPRINT-0507-001: commit one registration aggregate for one
 * learner in one academic year and semester. The caller states the aggregate
 * version it validated against (base_version) and an idempotency intent_id.
 */
export class CommitTertiaryRegistrationDto {
  @ApiProperty({ description: 'Idempotency key for this commit intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  semester!: number;

  @ApiProperty({
    description:
      'Number of registration aggregates the caller validated against for this learner, year and semester',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  base_version!: number;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Course offerings to reserve together (all-or-none)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  offering_ids!: string[];
}
