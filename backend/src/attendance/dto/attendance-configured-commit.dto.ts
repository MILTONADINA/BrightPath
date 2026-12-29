import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/** Explicit marks only. UNMARKED is never a committable mark (FR-012). */
export const COMMIT_MARK_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;

/** One deliberate mark for one roster learner. */
export class CommitMarkDto {
  @ApiProperty({ format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ enum: COMMIT_MARK_STATUSES })
  @IsIn(COMMIT_MARK_STATUSES)
  status!: (typeof COMMIT_MARK_STATUSES)[number];
}

/**
 * Commit one complete reviewed aggregate. The marks must cover every roster learner
 * exactly once; the base roster and policy versions are the ones the session was
 * opened against (a stale roster or policy is a typed conflict, never an overwrite).
 */
export class CommitConfiguredSessionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same commit',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    example: 1,
    minimum: 1,
    description: 'roster_version the marks were taken against',
  })
  @IsInt()
  @Min(1)
  base_roster_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'policy_version_id the session was opened against',
  })
  @CanonicalUuid()
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({ type: [CommitMarkDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => CommitMarkDto)
  marks!: CommitMarkDto[];
}
