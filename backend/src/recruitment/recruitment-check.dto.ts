import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export const CHECK_KINDS = ['reference', 'background', 'safeguarding'] as const;
export const CHECK_BASES = ['consent', 'legal_basis'] as const;

/**
 * Record a reference, background or safeguarding check (FR-006). A legal basis
 * is required: without one the check is refused with a typed error, not stored.
 */
export class RecordRecruitmentCheckDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same check.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: CHECK_KINDS })
  @IsIn(CHECK_KINDS)
  kind!: (typeof CHECK_KINDS)[number];

  @ApiPropertyOptional({
    enum: CHECK_BASES,
    description:
      'Consent or other legal basis. Required: an absent basis is refused.',
  })
  @IsOptional()
  @IsIn(CHECK_BASES)
  basis?: (typeof CHECK_BASES)[number];

  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  source_ref!: string;

  @ApiProperty({ description: 'Whether the source has been verified.' })
  @IsBoolean()
  verified_source!: boolean;

  @ApiProperty({
    minLength: 1,
    maxLength: 500,
    description: 'Why this check is relevant to the job.',
  })
  @IsString()
  @Length(1, 500)
  relevance_note!: string;
}

export class DisputeRecruitmentCheckDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same dispute.',
  })
  @IsUUID()
  intent_id!: string;
}

/** Resolve an open dispute: `allow` lets the source inform a decision again; `uphold` keeps it excluded. */
export class ResolveRecruitmentCheckDisputeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same resolution.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['allow', 'uphold'] })
  @IsIn(['allow', 'uphold'])
  outcome!: 'allow' | 'uphold';
}
