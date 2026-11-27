import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { LearnerMembershipPageQueryDto } from './learner-membership.dto';

/**
 * Bodies of the external-transfer saga of feature 22 (FR-011, FR-018, FR-019).
 * Every stage is its own request with its own intent; tenant, leaf and actor
 * come from the principal and grant. Bodies are closed: an extra property (for
 * example unmapped sensitive data in a transfer-in packet) is rejected by the
 * global whitelist/forbidNonWhitelisted validation.
 */

const REF = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
const FIELD_KEY = /^[a-z][a-z0-9_]{0,63}$/;

export const LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS = ['out', 'in'] as const;
export const LEARNER_MEMBERSHIP_TRANSFER_DECISIONS = [
  'approve',
  'refuse',
] as const;
/**
 * Handover-side stages, each its own saga state: `effective` (effective
 * handover), `source_closed` (source closure; for a transfer-out this closes
 * the local membership as transferred_out), `destination_enrolled` /
 * `destination_failed` (destination enrolment outcome).
 */
export const LEARNER_MEMBERSHIP_HANDOVER_STEPS = [
  'effective',
  'source_closed',
  'destination_enrolled',
  'destination_failed',
] as const;
export type LearnerMembershipHandoverStep =
  (typeof LEARNER_MEMBERSHIP_HANDOVER_STEPS)[number];

/** Why a saga is compensated (closed vocabulary; no free text reaches audit). */
export const LEARNER_MEMBERSHIP_COMPENSATION_REASONS = [
  'destination_failed',
  'authority_revoked',
  'consent_revoked',
  'cancelled',
] as const;
export const LEARNER_MEMBERSHIP_TRANSFER_STATES = [
  'requested',
  'source_approved',
  'source_refused',
  'staged',
  'reconciliation_open',
  'destination_accepted',
  'destination_rejected',
  'packet_issued',
  'handed_over',
  'source_closed',
  'destination_failed',
  'completed',
  'compensated',
] as const;

export class LearnerMembershipTransferOpenDto {
  @ApiProperty({
    enum: LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS,
    description:
      'out: this leaf is the source; in: this leaf is the destination',
  })
  @IsIn(LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS)
  direction!: (typeof LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Local learner (transfer-out only)',
  })
  @ValidateIf(
    (dto: LearnerMembershipTransferOpenDto) => dto.direction === 'out',
  )
  @IsUUID()
  learner_id?: string;

  @ApiProperty({
    description: 'Opaque reference to the external counterpart institution',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  counterpart_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipTransferDecisionDto {
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_TRANSFER_DECISIONS })
  @IsIn(LEARNER_MEMBERSHIP_TRANSFER_DECISIONS)
  decision!: (typeof LEARNER_MEMBERSHIP_TRANSFER_DECISIONS)[number];

  @ApiProperty({
    description: 'Opaque reference to the decision evidence or authority',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  evidence_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipTransferHandoverDto {
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_HANDOVER_STEPS })
  @IsIn(LEARNER_MEMBERSHIP_HANDOVER_STEPS)
  step!: LearnerMembershipHandoverStep;

  @ApiProperty({
    description:
      'Opaque reference to the handover or counterpart confirmation evidence',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  evidence_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** The minimum external record admitted for staging; nothing else is accepted. */
export class LearnerMembershipTransferPacketDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 300,
    description: 'Full name in any script, single field',
  })
  @IsString()
  @Length(1, 300)
  full_name!: string;

  @ApiProperty({ example: '2014-05-02' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date_of_birth!: string;

  @ApiProperty({
    description: 'The source institution reference for this learner',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  external_learner_ref!: string;
}

export class LearnerMembershipTransferAdmitDto {
  @ApiProperty({
    description: 'Opaque reference to the (untrusted) source of the packet',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  source_ref!: string;

  @ApiProperty({ type: LearnerMembershipTransferPacketDto })
  @ValidateNested()
  @Type(() => LearnerMembershipTransferPacketDto)
  packet!: LearnerMembershipTransferPacketDto;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipTransferExportDto {
  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 20,
    description:
      'Packet field keys; each must be in the approved minimum packet',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(FIELD_KEY, { each: true })
  fields!: string[];

  @ApiProperty({
    description: 'Reference to the recipient/destination confirmation',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  recipient_confirmation_ref!: string;

  @ApiProperty({
    description: 'Reference to the recorded consent or lawful basis',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  basis_ref!: string;

  @ApiProperty({
    description: 'Expiry of the packet (ISO 8601 date-time, in the future)',
  })
  @IsDateString({ strict: true })
  expires_at!: string;

  @ApiProperty({
    description: 'The issuer confirmed the irreversible-download warning',
    enum: [true],
  })
  @IsBoolean()
  @Equals(true)
  irreversible_download_acknowledged!: boolean;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipTransferCompensationDto {
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_COMPENSATION_REASONS })
  @IsIn(LEARNER_MEMBERSHIP_COMPENSATION_REASONS)
  reason_class!: (typeof LEARNER_MEMBERSHIP_COMPENSATION_REASONS)[number];

  @ApiProperty({
    description: 'Opaque reference to the compensation evidence',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  evidence_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipTransferListQueryDto extends LearnerMembershipPageQueryDto {
  @ApiPropertyOptional({ enum: LEARNER_MEMBERSHIP_TRANSFER_STATES })
  @IsOptional()
  @IsIn(LEARNER_MEMBERSHIP_TRANSFER_STATES)
  state?: string;

  @ApiPropertyOptional({ enum: LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS })
  @IsOptional()
  @IsIn(LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS)
  direction?: string;
}

/* ------------------------------------------------------------------ */
/* Response shapes (documentation of what the transfer services return) */
/* ------------------------------------------------------------------ */

export const LEARNER_MEMBERSHIP_TRANSFER_STAGES = [
  'request',
  'source_decision',
  'admit',
  'destination_decision',
  'export',
  'handover',
  'source_closure',
  'destination_enrolment',
  'compensation',
] as const;

export class LearnerMembershipTransferSagaDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_TRANSFER_DIRECTIONS })
  direction!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_TRANSFER_STATES })
  state!: string;

  @ApiProperty({
    description:
      'True only in state completed; never for a pending, refused or failed saga',
  })
  completed!: boolean;

  @ApiProperty({
    type: String,
    enum: LEARNER_MEMBERSHIP_TRANSFER_STAGES,
    nullable: true,
    description: 'The refused or failed stage, if any',
  })
  failed_stage!: string | null;

  @ApiProperty({
    enum: LEARNER_MEMBERSHIP_TRANSFER_STAGES,
    isArray: true,
    description: 'Stages that may be recorded next',
  })
  next_stages!: string[];

  @ApiProperty({
    enum: ['none'],
    description: 'This feature never grants destination learner access',
  })
  destination_access!: 'none';

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Local learner (transfer-out only)',
  })
  learner_id!: string | null;

  @ApiProperty({ maxLength: 200 })
  counterpart_ref!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class LearnerMembershipTransferStageDto {
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_TRANSFER_STAGES })
  stage!: string;

  @ApiProperty()
  outcome!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_TRANSFER_STATES })
  from_state!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_TRANSFER_STATES })
  to_state!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class LearnerMembershipTransferDetailDto extends LearnerMembershipTransferSagaDto {
  @ApiProperty({ type: [LearnerMembershipTransferStageDto], maxItems: 100 })
  stages!: LearnerMembershipTransferStageDto[];

  @ApiProperty({
    description:
      'False when the saga has more than 100 stage rows (never expected)',
  })
  stages_complete!: boolean;
}

export class LearnerMembershipTransferPageDto {
  @ApiProperty({ type: [LearnerMembershipTransferSagaDto], maxItems: 100 })
  data!: LearnerMembershipTransferSagaDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  complete!: boolean;
}

export class LearnerMembershipTransferAdmitResultDto extends LearnerMembershipTransferSagaDto {
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  transfer_in_record_id!: string | null;

  @ApiProperty({
    type: String,
    enum: ['staged', 'conflict'],
    nullable: true,
    description:
      'conflict: a possible duplicate of a local learner opened a reconciliation case (never a merge)',
  })
  reconciliation_state!: string | null;
}

export class LearnerMembershipHandoverPacketDto {
  @ApiProperty({ type: [String] })
  fields!: string[];

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string', nullable: true },
    nullable: true,
    description:
      'Packet values, returned once on first issue; null on a replay',
  })
  values!: Record<string, string | null> | null;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;
}

export class LearnerMembershipHandoverDeliveryDto {
  @ApiProperty({
    enum: ['not_dispatched', 'dispatched'],
    description: 'Sandbox adapter: always not_dispatched',
  })
  status!: string;

  @ApiProperty({ nullable: true, type: String })
  reference!: string | null;
}

export class LearnerMembershipHandoverResultDto extends LearnerMembershipTransferSagaDto {
  @ApiProperty({ type: LearnerMembershipHandoverPacketDto })
  packet!: LearnerMembershipHandoverPacketDto;

  @ApiProperty({ type: LearnerMembershipHandoverDeliveryDto, nullable: true })
  delivery!: LearnerMembershipHandoverDeliveryDto | null;

  @ApiProperty()
  irreversible_download_warning!: string;
}
