import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

/**
 * FR-003 / FR-004 / BP-BLUEPRINT-0507-001: evaluate one learner's proposed
 * course offerings against one consistent read of the learner, the semester
 * window and the offerings. Read-only; nothing is reserved.
 */
export class EvaluateTertiaryRegistrationDto {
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
    type: [String],
    format: 'uuid',
    description: 'Course offerings to evaluate together',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  offering_ids!: string[];
}
