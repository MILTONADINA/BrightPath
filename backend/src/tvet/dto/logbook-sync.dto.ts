import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Where the learner authored the entry (feature-92 FR-014, Security, Privacy & Offline). */
export const TVET_PLACEMENT_LOG_ORIGINS = ['online', 'offline'] as const;
export type TvetPlacementLogOrigin =
  (typeof TVET_PLACEMENT_LOG_ORIGINS)[number];

/**
 * POST /tvet/attachments/:attachmentId/log-sync body (feature-92 FR-014,
 * FR-015, US-92.7). One learner-authored log entry with a client-generated
 * stable identity and device/sequence provenance. The server computes the
 * content digest and server time; the client time is stored as a claim only.
 */
export class TvetPlacementLogSyncEntryDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client-generated stable entry identity. Re-submitting the same identity with the same content returns the stored version; different content is PLACEMENT.SYNC.DIVERGENT',
  })
  @IsUUID()
  client_entry_id!: string;

  @ApiProperty({
    maxLength: 128,
    description: 'Opaque per-install device identity chosen by the client',
    example: 'device-7f3a',
  })
  @IsString()
  @Length(1, 128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  device_id!: string;

  @ApiProperty({
    minimum: 1,
    description:
      'Per-device monotonically increasing sequence. A value at or below the last accepted sequence for this device is PLACEMENT.SYNC.OUT_OF_ORDER',
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  device_seq!: number;

  @ApiProperty({
    maxLength: 128,
    description: 'Client intent identity for this submission (idempotency)',
    example: 'intent-log-sync-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    enum: TVET_PLACEMENT_LOG_ORIGINS,
    description:
      'offline: authored without connectivity and replayed. Offline-origin acceptance is deny-by-default (capability placement.log.offline_accept) and its bounds are undecided (open question 4)',
  })
  @IsIn(TVET_PLACEMENT_LOG_ORIGINS)
  origin!: TvetPlacementLogOrigin;

  @ApiPropertyOptional({
    format: 'date-time',
    nullable: true,
    description:
      'Device clock time the learner authored the entry. A claim only: it never marks the entry verified',
  })
  @IsOptional()
  @IsDateString()
  client_authored_at?: string;

  @ApiProperty({ description: 'Entry date (claim)', example: '2026-11-10' })
  @IsDateString()
  entry_date!: string;

  // FR-015 (feature 79): same 2000-char bound as the online entry DTO.
  @ApiProperty({
    description: 'Activities performed (required)',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  activities_description!: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Skills learned',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  skills_learned?: string;

  @ApiPropertyOptional({
    nullable: true,
    minimum: 0,
    maximum: 24,
    description: 'Hours worked (claim)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(24)
  hours_worked?: number;

  @ApiPropertyOptional({
    nullable: true,
    minimum: 0,
    maximum: 104,
    description: 'Week number',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(104)
  week_number?: number;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 100,
    description:
      'Attachment references. Attachment intake is disabled (OWNER-FILE-001 keeps BP-FILE-* off): any non-empty list is refused with PLACEMENT.ATTACHMENT.INTAKE_DISABLED and nothing is written',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(1, 512, { each: true })
  attachment_refs?: string[];
}

/** Paged list query (max 100 per page). */
export class TvetPlacementLogPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TvetPlacementLogSyncRecordDto {
  @ApiProperty({ format: 'uuid' }) client_entry_id!: string;
  @ApiProperty() device_id!: string;
  @ApiProperty() device_seq!: number;
  @ApiProperty({ enum: TVET_PLACEMENT_LOG_ORIGINS })
  origin!: TvetPlacementLogOrigin;
  @ApiProperty({ description: 'SHA-256 hex digest computed by the server' })
  content_digest!: string;
  @ApiProperty({ format: 'date-time' }) server_received_at!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  client_authored_at!: string | null;
  @ApiProperty({ format: 'uuid' }) logbook_id!: string;
  @ApiProperty({ description: 'The entry version committed by this sync' })
  entry_version!: number;
}

/** Response of the sync operation. */
export class TvetPlacementLogSyncResultDto {
  @ApiProperty({
    enum: ['created', 'duplicate'],
    description:
      'duplicate: the identity was already stored with identical content; the stored version is returned and nothing new is written',
  })
  outcome!: 'created' | 'duplicate';

  @ApiProperty({ type: TvetPlacementLogSyncRecordDto })
  sync!: TvetPlacementLogSyncRecordDto;

  @ApiProperty({ description: 'Current version of the stored entry' })
  current_entry_version!: number;

  @ApiProperty({
    description: 'The entry was later corrected by a superseding entry',
  })
  superseded!: boolean;

  @ApiProperty({
    enum: ['claimed'],
    description: 'A synced entry is a claim until attested',
  })
  claim_status!: 'claimed';

  @ApiProperty({
    enum: ['unverified_claim'],
    description: 'A timestamp, device or sync alone never verifies work',
  })
  verification!: 'unverified_claim';
}

export class TvetPlacementLogDeviceAckDto {
  @ApiProperty() device_id!: string;
  @ApiProperty({ description: 'Highest sequence the server acknowledged' })
  last_acknowledged_seq!: number;
  @ApiProperty() acknowledged_entries!: number;
  @ApiProperty({ format: 'date-time' }) last_server_received_at!: string;
}

/**
 * Server-acknowledged entries per device for one placement. Anything a
 * device holds that is not listed here is NOT saved on the server (truthful
 * loss state for a lost device, US-92.7).
 */
export class TvetPlacementLogDeviceAckPageDto {
  @ApiProperty({ type: [TvetPlacementLogDeviceAckDto] })
  items!: TvetPlacementLogDeviceAckDto[];
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty({ description: 'More devices exist beyond this page' })
  has_more!: boolean;
}

export class TvetPlacementSupervisorEvidenceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() entry_version!: number;
  @ApiProperty() purpose!: string;
  @ApiProperty({
    description:
      'quarantined evidence never satisfies minimum evidence; storage paths are not disclosed',
  })
  scan_state!: string;
}

export class TvetPlacementSupervisorEntryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() entry_version!: number;
  @ApiProperty({ format: 'date' }) entry_date!: string;
  @ApiProperty({ nullable: true, type: Number }) week_number!: number | null;
  @ApiProperty({ nullable: true, type: Number }) hours_worked!: number | null;
  @ApiProperty() activities_description!: string;
  @ApiProperty({ nullable: true, type: String }) skills_learned!: string | null;
  @ApiProperty({
    description:
      'Supervisor attestations bound to this exact version by a supervisor whose assignment covered the signing time',
  })
  counted_supervisor_attestations!: number;
  @ApiProperty({
    description:
      'Supervisor attestations on this version that do not count (signer authority not in force at signing time)',
  })
  uncounted_supervisor_attestations!: number;
  @ApiProperty() learner_attested!: boolean;
  @ApiProperty({ enum: ['unverified_claim', 'attested'] })
  verification!: 'unverified_claim' | 'attested';
  @ApiProperty({ type: [TvetPlacementSupervisorEvidenceDto] })
  evidence!: TvetPlacementSupervisorEvidenceDto[];
}

export class TvetPlacementSupervisorPlacementDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date' }) start_date!: string;
  @ApiProperty({ format: 'date' }) end_date!: string;
  @ApiProperty({
    format: 'uuid',
    description: 'Current assignment of the caller',
  })
  assignment_id!: string;
}

/** GET /tvet/supervisor/placements/:id/view response (purpose-scoped). */
export class TvetPlacementSupervisorViewDto {
  @ApiProperty({ type: TvetPlacementSupervisorPlacementDto })
  placement!: TvetPlacementSupervisorPlacementDto;
  @ApiProperty({ type: [TvetPlacementSupervisorEntryDto] })
  entries!: TvetPlacementSupervisorEntryDto[];
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() has_more!: boolean;
}
