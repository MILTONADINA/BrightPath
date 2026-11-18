import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TertiaryPageQueryDto } from './tertiary-base.dto';

/**
 * Read projections of the graduation lane (feature 84, US-84.9 and US-84.10).
 * Award, clearance, ceremony, registration, certificate and invitation are
 * SEPARATE projections with separate routes: no DTO here merges them into one
 * "graduation status", and none carries certificate bytes or a signature.
 */

export const TERTIARY_GRADUATION_CLEARANCE_KINDS = [
  'debt',
  'library',
  'accommodation',
  'ceremony_logistics',
] as const;
export const TERTIARY_GRADUATION_CEREMONY_STATUSES = [
  'published',
  'superseded',
] as const;
export const TERTIARY_GRADUATION_REGISTRATION_STATES = [
  'RESERVED',
  'CANCELLED',
] as const;
export const TERTIARY_GRADUATION_CERTIFICATE_STATUSES = [
  'ISSUED',
  'SUPERSEDED',
  'REVOKED',
] as const;
export const TERTIARY_GRADUATION_INVITATION_STATES = [
  'QUEUED',
  'DISPATCHED',
  'WITHDRAWN',
  'DECLINED',
  'EXPIRED',
] as const;

// ------------------------------------------------------------------ queries

export class TertiaryGraduationAwardListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({ maxLength: 128, description: 'Opaque learner ref' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref?: string;
}

export class TertiaryGraduationClearanceListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({ maxLength: 128, description: 'Opaque learner ref' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref?: string;

  @ApiPropertyOptional({ enum: TERTIARY_GRADUATION_CLEARANCE_KINDS })
  @IsOptional()
  @IsIn([...TERTIARY_GRADUATION_CLEARANCE_KINDS])
  kind?: (typeof TERTIARY_GRADUATION_CLEARANCE_KINDS)[number];
}

export class TertiaryGraduationCeremonyListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({
    maxLength: 128,
    description: 'Stable key shared by every version of one ceremony',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  ceremony_key?: string;

  @ApiPropertyOptional({
    enum: TERTIARY_GRADUATION_CEREMONY_STATUSES,
    default: 'published',
    description: 'Published versions unless superseded history is asked for',
  })
  @IsOptional()
  @IsIn([...TERTIARY_GRADUATION_CEREMONY_STATUSES])
  status?: (typeof TERTIARY_GRADUATION_CEREMONY_STATUSES)[number];
}

export class TertiaryGraduationRegistrationListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({ enum: TERTIARY_GRADUATION_REGISTRATION_STATES })
  @IsOptional()
  @IsIn([...TERTIARY_GRADUATION_REGISTRATION_STATES])
  state?: (typeof TERTIARY_GRADUATION_REGISTRATION_STATES)[number];
}

export class TertiaryGraduationCertificateListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Certified award' })
  @IsOptional()
  @IsUUID()
  award_id?: string;
}

export class TertiaryGraduationInvitationListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Award of the invitee' })
  @IsOptional()
  @IsUUID()
  award_id?: string;

  @ApiPropertyOptional({ enum: TERTIARY_GRADUATION_INVITATION_STATES })
  @IsOptional()
  @IsIn([...TERTIARY_GRADUATION_INVITATION_STATES])
  state?: (typeof TERTIARY_GRADUATION_INVITATION_STATES)[number];
}

// ------------------------------------------------------------------- awards

/** The classification authority an award was earned under (never example bands). */
export class TertiaryGraduationClassificationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'Exact award policy version' })
  policy_version_id!: string;

  @ApiProperty()
  scale_version!: string;

  @ApiProperty()
  rounding_version!: string;

  @ApiProperty()
  repeat_treatment!: string;

  @ApiProperty({ description: 'Decimal string' })
  final_score!: string;

  @ApiProperty()
  class_code!: string;
}

export class TertiaryGraduationAwardDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  learner_ref!: string;

  @ApiProperty()
  award_ref!: string;

  @ApiProperty()
  audience!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty({ type: String, format: 'date' })
  awarded_on!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  awarded_at!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The correcting award version, when one exists',
  })
  superseded_by_id!: string | null;

  @ApiProperty({ type: TertiaryGraduationClassificationDto, nullable: true })
  classification!: TertiaryGraduationClassificationDto | null;
}

export class TertiaryGraduationAwardPageDto {
  @ApiProperty({ type: [TertiaryGraduationAwardDto] })
  data!: TertiaryGraduationAwardDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

// --------------------------------------------------------------- clearances

/** Present only on a RESTRICTED record: its own policy, notice and appeal. */
export class TertiaryGraduationRestrictionDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  restriction_scope!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notice_ref!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  appeal_until!: string | null;
}

/** A clearance record. It never carries or alters an earned result. */
export class TertiaryGraduationClearanceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  learner_ref!: string;

  @ApiProperty({ enum: TERTIARY_GRADUATION_CLEARANCE_KINDS })
  kind!: string;

  @ApiProperty({ enum: ['OPEN', 'CLEARED', 'RESTRICTED'] })
  status!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  recorded_at!: string;

  @ApiProperty({ type: TertiaryGraduationRestrictionDto, nullable: true })
  restriction!: TertiaryGraduationRestrictionDto | null;
}

export class TertiaryGraduationClearancePageDto {
  @ApiProperty({ type: [TertiaryGraduationClearanceDto] })
  data!: TertiaryGraduationClearanceDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

// --------------------------------------------------------------- ceremonies

export class TertiaryGraduationCeremonyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  ceremony_key!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  audience!: string;

  @ApiProperty()
  capacity!: number;

  @ApiProperty()
  reserved_count!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  interval_start!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Exclusive end (half-open interval)',
  })
  interval_end!: string;

  @ApiProperty({ enum: TERTIARY_GRADUATION_CEREMONY_STATUSES })
  status!: string;
}

export class TertiaryGraduationCeremonyPageDto {
  @ApiProperty({ type: [TertiaryGraduationCeremonyDto] })
  data!: TertiaryGraduationCeremonyDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

// ------------------------------------------------------------ registrations

export class TertiaryGraduationRegistrationEventDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'REGISTERED or CANCELLED' })
  event!: string;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

export class TertiaryGraduationAttendanceVersionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty({ enum: ['PRESENT', 'NOT_PRESENT'] })
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  correction_reason!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

export class TertiaryGraduationRegistrationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  ceremony_id!: string;

  @ApiProperty({ format: 'uuid' })
  award_id!: string;

  @ApiProperty({ enum: TERTIARY_GRADUATION_REGISTRATION_STATES })
  state!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({
    type: [TertiaryGraduationRegistrationEventDto],
    description: 'Retained history, oldest first (a cancel never deletes)',
  })
  events!: TertiaryGraduationRegistrationEventDto[];

  @ApiProperty({
    type: [TertiaryGraduationAttendanceVersionDto],
    description:
      'Attendance versions, oldest first; empty when none is recorded',
  })
  attendance!: TertiaryGraduationAttendanceVersionDto[];
}

export class TertiaryGraduationRegistrationPageDto {
  @ApiProperty({ type: [TertiaryGraduationRegistrationDto] })
  data!: TertiaryGraduationRegistrationDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;

  @ApiProperty({
    description:
      'True when the bounded history read was cut; narrow the page to see all',
  })
  history_truncated!: boolean;
}

// ------------------------------------------------------------- certificates

/** Certificate lineage. Bytes and signature are never part of a list. */
export class TertiaryGraduationCertificateDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  award_id!: string;

  @ApiProperty()
  award_version_no!: number;

  @ApiProperty({ description: 'SHA-256 hex content address' })
  content_sha256!: string;

  @ApiProperty()
  issuer_ref!: string;

  @ApiProperty({
    enum: TERTIARY_GRADUATION_CERTIFICATE_STATUSES,
    description:
      'Record lineage only; public validity is decided by verification',
  })
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  issued_at!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;

  @ApiProperty({ type: String, nullable: true })
  revocation_reason!: string | null;
}

export class TertiaryGraduationCertificatePageDto {
  @ApiProperty({ type: [TertiaryGraduationCertificateDto] })
  data!: TertiaryGraduationCertificateDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;

  @ApiProperty({
    description:
      'True when the bounded lineage read was cut; narrow the page to see all',
  })
  history_truncated!: boolean;
}

// -------------------------------------------------------------- invitations

/** An invitation carries no contact detail and no recipient reference here. */
export class TertiaryGraduationInvitationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  award_id!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  recipient_kind!: string;

  @ApiProperty()
  channel!: string;

  @ApiProperty({ enum: TERTIARY_GRADUATION_INVITATION_STATES })
  state!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expires_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  state_changed_at!: string;
}

export class TertiaryGraduationInvitationPageDto {
  @ApiProperty({ type: [TertiaryGraduationInvitationDto] })
  data!: TertiaryGraduationInvitationDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
