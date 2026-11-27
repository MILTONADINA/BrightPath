import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * FR-006 / US-88.4 / BP-BLUEPRINT-0506-001: evaluate one learner against the
 * prerequisites of the latest immutable version of one course. Records an
 * explainable decision; it reserves, enrols and charges nothing.
 */
export class EvaluatePrerequisitesDto {
  @ApiProperty({ description: 'Idempotency key for this evaluation' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Course whose prerequisites apply',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  course_key!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description:
      'Catalogue publication version the client read; a different live version yields a stale-catalogue outcome',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  catalogue_publication_version!: number;
}
