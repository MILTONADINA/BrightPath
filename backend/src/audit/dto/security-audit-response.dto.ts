import { ApiProperty } from '@nestjs/swagger';
import { AUDIT_BREAK_CLASSES } from '../../common/graph-security-audit-policy-helper';

/**
 * Response shapes of the audit access-grant, verification and evidence-export
 * routes (INV-CONTRACT-023). Each class mirrors the exact object its service
 * returns (the mapper is named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `AuditAccessGrantService.view` (exceptional support disclosure grant). */
export class AuditAccessGrantView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) grantee_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({
    type: String,
    enum: ['PENDING_APPROVAL', 'ACTIVE', 'EXPIRED', 'REVOKED'],
  })
  status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) requested_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;
}

/**
 * `AuditVerification`: VERIFIED carries `fact_count` and `head_hash`; BROKEN
 * carries `break_class`, `sequence` and `index` (the first break, no payload).
 */
export class AuditVerificationView {
  @ApiProperty({ type: String, enum: ['VERIFIED', 'BROKEN'] })
  status!: 'VERIFIED' | 'BROKEN';
  @ApiProperty({
    type: 'integer',
    required: false,
    description: 'VERIFIED only: facts covered',
  })
  fact_count?: number;
  @ApiProperty({
    type: String,
    required: false,
    description: 'VERIFIED only: chain head hash',
  })
  head_hash?: string;
  @ApiProperty({
    type: String,
    enum: [...AUDIT_BREAK_CLASSES],
    required: false,
    description: 'BROKEN only: class of the first break',
  })
  break_class?: string;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    required: false,
    description: 'BROKEN only: sequence of the first break, when known',
  })
  sequence?: number | null;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    required: false,
    description: 'BROKEN only: position in the manifest, when known',
  })
  index?: number | null;
}

/** `snapshotView` (audit-export.helper.ts): status, completeness and manifest; never facts. */
export class AuditExportSnapshotView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, enum: ['READY', 'EXPIRED'] }) status!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: String, enum: ['SCHOOL', 'TENANT'] })
  scope_kind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) window_start!: string;
  @ApiProperty({ type: String, format: 'date-time' }) window_end!: string;
  @ApiProperty({ type: 'integer' }) upper_sequence!: number;
  @ApiProperty({ type: 'integer' }) declared_total!: number;
  @ApiProperty({ type: String }) completeness!: string;
  @ApiProperty({ type: String }) policy_version!: string;
  @ApiProperty({ type: String }) manifest_digest!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The signed export manifest as stored',
  })
  manifest!: Record<string, unknown>;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
