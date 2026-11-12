import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** FR-017 / BP-BLUEPRINT-0511-001: assign one lecturer to one offering within the workload rule. */
export class AssignLecturerDto {
  @ApiProperty({ description: 'Idempotency key for this assignment' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school of the offering' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Lecturer (staff id)' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Offering to teach' })
  @IsUUID()
  offering_id!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description:
      'Workload rule version an authorised override applies to; refused unless it is the effective version',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  override_rule_version?: number;
}

/** Ending keeps the row and its historical workload; only the current projection changes. */
export class EndLecturerAssignmentDto {
  @ApiProperty({ description: 'Idempotency key for this change' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Assignment to end' })
  @IsUUID()
  assignment_id!: string;
}

export class LecturerWorkloadQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Lecturer (staff id)' })
  @IsUUID()
  staff_id!: string;
}
