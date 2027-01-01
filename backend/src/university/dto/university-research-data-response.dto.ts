import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response shapes of the university research draft, data-grant, ethics,
 * publication and supervisor routes (INV-CONTRACT-023). Each class names the
 * mapper or stored row it mirrors; the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `draftView` (university-research-drafts.helper.ts): register and scan. */
export class UniversityResearchDraftView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: 'integer', nullable: true })
  parent_version!: number | null;
  @ApiProperty({ type: String }) content_digest!: string;
  @ApiProperty({ type: String }) quarantine_state!: string;
  @ApiProperty({ type: String }) classification!: string;
  @ApiProperty({ type: 'integer' }) retention_days!: number;
}

/** `issueDraftCapability` (research-draft-partition.helper.ts). */
export class UniversityResearchDraftCapabilityView {
  @ApiProperty({ type: String, format: 'uuid' }) objectId!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) contentDigest!: string;
  @ApiProperty({ type: String, enum: ['draft_access'] }) purpose!: string;

  @ApiProperty({
    type: 'integer',
    description: 'Expiry instant in epoch milliseconds',
  })
  expiresAt!: number;
}

/** `research_data_grants` row (`UniversityResearchGrantsService.createGrant` and `revokeGrant`). */
export class UniversityResearchDataGrantView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) holder_user_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: Boolean }) active!: boolean;
  @ApiProperty({ type: String, format: 'uuid' }) granted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) granted_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  revoked_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  revoke_intent_id!: string | null;
}

/** `UniversityResearchGrantsService.participantDataAccess`. */
export class UniversityResearchParticipantDataAccessView {
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String, enum: ['participant_data'] }) purpose!: string;
  @ApiProperty({ type: String, enum: ['granted'] }) access!: string;
}

/** `approvalView` (university-research-ethics.helper.ts). */
export class UniversityResearchEthicsApprovalView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: [String] }) scope!: string[];
  @ApiProperty({ type: [String] }) site_ids!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: string | null;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  state_changed_at!: string | null;
}

/** `UniversityResearchEthicsReadsService.approvals` (keyset on the id). */
export class UniversityResearchEthicsApprovalPageView {
  @ApiProperty({ type: [UniversityResearchEthicsApprovalView], maxItems: 100 })
  items!: UniversityResearchEthicsApprovalView[];
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

/** `actedView`: what the ethics record and revoke routes answer. */
export class UniversityResearchEthicsActView extends UniversityResearchEthicsApprovalView {
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) acted_by!: string;
}

/** `publicationView` (university-research-publication.service.ts). */
export class UniversityResearchPublicationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;

  @ApiProperty({
    type: String,
    description: 'Provenance disclaimer derived from provenance_status',
  })
  label!: string;

  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String }) identifier_kind!: string;
  @ApiProperty({ type: String }) identifier_value!: string;
  @ApiProperty({ type: [String] }) contributor_roles!: string[];
  @ApiProperty({ type: String }) venue!: string;

  @ApiProperty({
    type: String,
    enum: ['UNVERIFIED', 'VERIFIED_BY_CONFIGURED_SOURCE'],
  })
  provenance_status!: string;

  @ApiProperty({ type: Boolean }) public_disclosure!: boolean;
}

/** `supervisorAssignmentView` (research-supervisor.helper.ts). */
export class UniversityResearchSupervisorAssignmentView {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  organization_id?: string;
  @ApiPropertyOptional({ type: String, format: 'uuid' }) acted_by?: string;
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) supervisor_id!: string;
  @ApiProperty({ type: String }) role!: string;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: string | null;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
  @ApiProperty({ type: 'integer' }) proposal_version!: number;
}
