import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  DRAFT_CLASSIFICATIONS,
  DRAFT_QUARANTINE_STATES,
  type DraftClassification,
  type DraftQuarantineState,
} from '../research-draft-partition.helper';
import {
  ETHICS_SUBJECT_CLASSES,
  type EthicsSubjectClass,
} from '../research-ethics-progress.helper';

/** A scan may record only a terminal quarantine outcome. */
type ScanOutcome = Exclude<DraftQuarantineState, 'pending_scan'>;

/** Quarantine outcomes a scan may record; a draft never returns to pending_scan. */
export const SCAN_OUTCOMES: ScanOutcome[] = DRAFT_QUARANTINE_STATES.filter(
  (state): state is ScanOutcome => state !== 'pending_scan',
);

/** Purposes a grant may name. Each is separate; none inherits from another. */
export const GRANT_PURPOSES = [
  'draft_access',
  'participant_data',
  'public_disclosure',
] as const;

/** Body for POST /university/research/:id/drafts - one exact, content-addressed revision. */
export class CreateResearchDraftDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Version this revision extends; null for the first draft',
    minimum: 1,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version?: number | null;

  @ApiProperty({
    description: 'SHA-256 of the exact bytes (lowercase hex)',
    minLength: 64,
    maxLength: 64,
  })
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  content_digest!: string;

  @ApiProperty({
    description: 'Opaque reference to the quarantined object (never a URL)',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @Matches(/^[A-Za-z0-9._/-]+$/)
  object_ref!: string;

  @ApiProperty({
    description: 'IP and data classification (required; no default)',
    enum: DRAFT_CLASSIFICATIONS,
  })
  @IsIn(DRAFT_CLASSIFICATIONS as readonly string[])
  classification!: DraftClassification;

  @ApiProperty({
    description:
      'Retention period in days set by policy (required; no default)',
    minimum: 1,
    maximum: 36500,
  })
  @IsInt()
  @Min(1)
  @Max(36500)
  retention_days!: number;

  @ApiProperty({
    description:
      'Ethics subject classes this revision was collected under (FR-007 gate; required)',
    enum: ETHICS_SUBJECT_CLASSES,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ETHICS_SUBJECT_CLASSES.length)
  @IsIn(ETHICS_SUBJECT_CLASSES as readonly string[], { each: true })
  subjects!: EthicsSubjectClass[];

  @ApiPropertyOptional({
    description: 'Sites this revision was collected at',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  site_ids?: string[];
}

/** Body for POST /university/research/:id/drafts/:draftId/scan. */
export class DraftScanResultDto {
  @ApiProperty({
    description: 'Scanner outcome for a draft awaiting its scan',
    enum: SCAN_OUTCOMES,
  })
  @IsIn(SCAN_OUTCOMES as readonly string[])
  state!: (typeof SCAN_OUTCOMES)[number];
}

/** Body for POST /university/research/:id/grants - one purpose for one holder. */
export class CreatePurposeGrantDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'User the grant is for', format: 'uuid' })
  @IsUUID()
  holder_user_id!: string;

  @ApiProperty({
    description: 'The single purpose granted; purposes never inherit',
    enum: GRANT_PURPOSES,
  })
  @IsIn(GRANT_PURPOSES as readonly string[])
  purpose!: (typeof GRANT_PURPOSES)[number];

  @ApiPropertyOptional({
    description:
      'FR-024: instant the grant stops satisfying its purpose (ISO 8601, in the future). Omitted, the grant lasts until revoked',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  valid_to?: string;
}

/** Body for POST /university/research/:id/grants/:grantId/revoke (FR-024). */
export class RevokePurposeGrantDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Query for GET /university/research/:id/drafts/:draftId/capability. */
export class DraftCapabilityQueryDto {
  @ApiProperty({
    description: 'Lifetime of the capability in seconds (required; no default)',
    minimum: 1,
    maximum: 900,
  })
  @IsInt()
  @Min(1)
  @Max(900)
  ttl_seconds!: number;
}
