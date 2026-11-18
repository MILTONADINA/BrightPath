import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';

/** A stored JSON column: any JSON value, or null. */
const JSON_VALUE = {
  nullable: true,
  oneOf: [
    { type: 'object' },
    { type: 'array', items: {} },
    { type: 'string' },
    { type: 'number' },
    { type: 'boolean' },
  ],
};

const DECIMAL = {
  type: String,
  nullable: true,
  description: 'Exact decimal string',
} as const;

const DATE_TIME = { type: String, format: 'date-time' } as const;
const NULLABLE_DATE_TIME = { ...DATE_TIME, nullable: true } as const;

const CLAIM_STATES = [
  'claimed',
  'attested_by_learner',
  'attested_by_supervisor',
  'disputed',
  'superseded',
] as const;

/** POST /tvet/logbook/:id/attest and /attest-supervisor: the attestation row. */
export class TvetLogbookAttestationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty() entry_version!: number;
  @ApiProperty({ format: 'uuid' }) logbook_id!: string;
  @ApiProperty() content_digest!: string;
  @ApiProperty({ format: 'uuid' }) signer_id!: string;
  @ApiProperty({ ...JSON_VALUE, description: 'Signer authority at signing' })
  signer_authority_snapshot!: Prisma.JsonValue;
  @ApiProperty() signature!: string;
  @ApiProperty(DATE_TIME) server_received_at!: Date;
}

/** POST /tvet/logbook/:id/evidence: the quarantined evidence row. */
export class TvetLogbookEvidenceAttachmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() entry_version!: number;
  @ApiProperty({ format: 'uuid' }) logbook_id!: string;
  @ApiProperty() storage_path!: string;
  @ApiProperty() scan_state!: string;
  @ApiProperty({ format: 'uuid' }) attached_by!: string;
}

/** POST /tvet/logbook/:id/correct: the superseding logbook entry row. */
export class TvetLogbookCorrectedEntryResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty(DATE_TIME) updated_at!: Date;
  @ApiProperty({ format: 'uuid' }) attachment_id!: string;
  @ApiProperty(DATE_TIME) entry_date!: Date;
  @ApiProperty() entry_version!: number;
  @ApiProperty({ type: Number, nullable: true }) week_number!: number | null;
  @ApiProperty({ type: Number, nullable: true }) hours_worked!: number | null;
  @ApiProperty() activities_description!: string;
  @ApiProperty({ type: String, nullable: true })
  skills_learned!: string | null;
  @ApiProperty({ type: String, nullable: true })
  supervisor_signature_url!: string | null;
  @ApiProperty({ type: String, nullable: true })
  supervisor_comments!: string | null;
  @ApiProperty(NULLABLE_DATE_TIME) uploaded_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  correction_intent_id!: string | null;
}

/** POST /tvet/programs/:programId/placement-assessment-schemas. */
export class TvetPlacementAssessmentSchemaResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty({ format: 'uuid' }) program_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty() accreditor_ref!: string;
}

export class TvetPlacementAssessmentSchemaComponentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() component_key!: string;
  @ApiProperty({ format: 'uuid' }) schema_id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() scale_kind!: string;
  @ApiProperty({ ...JSON_VALUE }) scale_values!: Prisma.JsonValue;
  @ApiProperty(DECIMAL) scale_min!: Prisma.Decimal | null;
  @ApiProperty(DECIMAL) scale_max!: Prisma.Decimal | null;
  @ApiProperty({ ...JSON_VALUE }) passing_values!: Prisma.JsonValue;
  @ApiProperty(DECIMAL) passing_min!: Prisma.Decimal | null;
  @ApiProperty(DECIMAL) weight_percent!: Prisma.Decimal | null;
  @ApiProperty({ ...JSON_VALUE }) required_roles!: Prisma.JsonValue;
}

/** GET .../placement-assessment-schemas/current: the schema with components. */
export class TvetPlacementAssessmentSchemaCurrentResponseDto extends TvetPlacementAssessmentSchemaResponseDto {
  @ApiProperty({ type: [TvetPlacementAssessmentSchemaComponentRowDto] })
  components!: TvetPlacementAssessmentSchemaComponentRowDto[];
}

export class TvetPlacementAssessmentRequirementComponentDto {
  @ApiProperty() component_key!: string;
  @ApiProperty() label!: string;
  @ApiProperty() scale_kind!: string;
  @ApiProperty({ ...JSON_VALUE }) scale_values!: Prisma.JsonValue;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string',
  })
  scale_min!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string',
  })
  scale_max!: string | null;
  @ApiProperty({ ...JSON_VALUE }) passing_values!: Prisma.JsonValue;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string',
  })
  passing_min!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string',
  })
  weight_percent!: string | null;
  @ApiProperty({ ...JSON_VALUE }) required_roles!: Prisma.JsonValue;
}

/** GET /tvet/attachments/:id/assessment-requirements. */
export class TvetPlacementAssessmentRequirementsResponseDto {
  @ApiProperty() schema_version!: number;
  @ApiProperty() accreditor_ref!: string;
  @ApiProperty({ type: [TvetPlacementAssessmentRequirementComponentDto] })
  components!: TvetPlacementAssessmentRequirementComponentDto[];
}

export class TvetPlacementAssessmentOutcomeRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty() component_key!: string;
  @ApiProperty({ format: 'uuid' }) schema_id!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty() role!: string;
  @ApiProperty({ format: 'uuid' }) assessor_id!: string;
  @ApiProperty() outcome!: string;
}

/** POST /tvet/attachments/:id/assessments. */
export class TvetPlacementAssessmentRecordResponseDto {
  @ApiProperty() schema_version!: number;
  @ApiProperty({ type: [TvetPlacementAssessmentOutcomeRowDto] })
  outcomes!: TvetPlacementAssessmentOutcomeRowDto[];
}

/** POST /tvet/attachments/:id/conflict-declarations. */
export class TvetPlacementConflictDeclarationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty({ format: 'uuid' }) declared_actor_id!: string;
  @ApiProperty({ format: 'uuid' }) declared_by!: string;
}

/** POST /tvet/attachments/:id/plan-obligations. */
export class TvetPlacementPlanObligationsResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) published_by!:
    string | null;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty() duration_days!: number;
  @ApiProperty() attendance_min_percent!: number;
  @ApiProperty() log_frequency_days!: number;
  @ApiProperty() min_evidence_items!: number;
  @ApiProperty({ ...JSON_VALUE }) evidence_obligations!: Prisma.JsonValue;
}

/** POST /tvet/placement-requirements. */
export class TvetPlacementRequirementVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) created_by!:
    string | null;
  @ApiProperty() requirement_version!: number;
  @ApiProperty({ format: 'uuid' }) program_id!: string;
  @ApiProperty() placement_required!: boolean;
}

/** POST /tvet/placement-evidence. */
export class TvetPlacementEvidenceVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) recorded_by!:
    string | null;
  @ApiProperty() subject_kind!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty() evidence_class!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  owner_user_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) owner_role!: string | null;
  @ApiProperty(DATE_TIME) valid_from!: Date;
  @ApiProperty(DATE_TIME) valid_until!: Date;
  @ApiProperty() digest!: string;
}

/** POST /tvet/attachments/:id/outcomes: the stored outcome row. */
export class TvetPlacementOutcomeRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: Number, nullable: true })
  schema_version!: number | null;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty() outcome_kind!: string;
  @ApiProperty() base_version!: number;
  @ApiProperty({ ...JSON_VALUE }) evidence_refs!: Prisma.JsonValue;
  @ApiProperty({ ...JSON_VALUE }) rule_snapshot!: Prisma.JsonValue;
  @ApiProperty({ format: 'uuid' }) decided_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) supersedes!:
    string | null;
}

/** POST /tvet/attachments/:id/supervisor: the supervisor-of-record row. */
export class TvetPlacementSupervisorAssignmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty(DATE_TIME) valid_from!: Date;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  staff_user_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  external_contact_name!: string | null;
  @ApiProperty(NULLABLE_DATE_TIME) valid_to!: Date | null;
  @ApiProperty({ format: 'uuid' }) assigned_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) replaces_id!:
    string | null;
}

/** GET /tvet/logbook/:id/claim-state. */
export class TvetPlacementLogClaimStateResponseDto {
  @ApiProperty({ format: 'uuid' }) entry_id!: string;
  @ApiProperty() entry_version!: number;
  @ApiProperty({ enum: CLAIM_STATES })
  claim_state!: (typeof CLAIM_STATES)[number];
  @ApiProperty() learner_attested!: boolean;
  @ApiProperty() supervisor_attested!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  open_dispute_id!: string | null;
  @ApiProperty() supervisor_attestation_pending!: boolean;
}

/** POST /tvet/logbook/:id/dispute: the open dispute row. */
export class TvetPlacementLogDisputeResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() entry_version!: number;
  @ApiProperty({ format: 'uuid' }) logbook_id!: string;
  @ApiProperty({ format: 'uuid' }) raised_by!: string;
  @ApiProperty() raised_as!: string;
}

/** POST /tvet/logbook-disputes/:disputeId/resolve: the resolution row. */
export class TvetPlacementLogDisputeResolutionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty(DATE_TIME) created_at!: Date;
  @ApiProperty() intent_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() outcome!: string;
  @ApiProperty({ format: 'uuid' }) dispute_id!: string;
  @ApiProperty({ format: 'uuid' }) resolved_by!: string;
}
