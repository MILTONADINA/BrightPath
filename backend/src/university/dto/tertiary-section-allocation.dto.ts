import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * FR-018 / BP-BLUEPRINT-0512-001: place one learner in one section of a
 * published offering under the programme's versioned placement policy.
 */
export class AllocateSectionDto {
  @ApiProperty({ description: 'Idempotency key for this allocation' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school of the offering' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Published offering' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Learner being placed' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Section of the offering' })
  @IsUUID()
  section_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'Placement policy version the caller read; a changed policy refuses',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  policy_version!: number;
}
