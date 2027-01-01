import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the feature-33 security-operations routes
 * (INV-CONTRACT-023). Each class mirrors the exact object its service returns
 * (the mapper is named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

const SITE_SAFETY = ['not_decided', 'decided_safe', 'decided_not_safe'];
const VISITOR_STATES = [
  'on_site',
  'departed',
  'expired_not_confirmed_departed',
];
const ROUND_STATES = ['completed', 'incomplete', 'flagged'];

/** `workOrderView` (facility-work-orders.helper.ts). */
export class FacilityWorkOrderView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) type_code!: string;
  @ApiProperty({ type: String }) title!: string;
  @ApiProperty({ type: String }) location_label!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  linked_security_incident_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  linked_maintenance_request_id!: string | null;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  assignee_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approver_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  completed_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completed_at!: string | null;
  @ApiProperty({
    type: String,
    enum: SITE_SAFETY,
    description: 'Only a separately recorded safety decision sets this',
  })
  site_safety!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `FacilityWorkOrdersService.list`: `securityPage` with mapped items. */
export class FacilityWorkOrderPage {
  @ApiProperty({ type: [FacilityWorkOrderView] })
  data!: FacilityWorkOrderView[];
  @ApiProperty({ type: Boolean }) has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

/** `projectVisitorEntry` (security-visitor-entries.helper.ts). */
export class SecurityVisitorEntryView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) visitor_name!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: String, nullable: true }) host_name!: string | null;
  @ApiProperty({
    type: String,
    required: false,
    description: 'Present only when the entry procedure required it',
  })
  id_document_number?: string;
  @ApiProperty({
    type: String,
    required: false,
    description: 'Present only when the entry procedure required it',
  })
  phone?: string;
  @ApiProperty({
    type: String,
    required: false,
    description: 'Present only when the entry procedure required it',
  })
  email?: string;
  @ApiProperty({ type: String }) retention_class!: string;
  @ApiProperty({ type: 'integer' }) procedure_version!: number;
  @ApiProperty({ type: Boolean }) staff_performed_procedure!: boolean;
  @ApiProperty({ type: Boolean, description: 'Always false: no clearance' })
  cleared!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) entered_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  exited_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expired_at!: string | null;
  @ApiProperty({ type: String, enum: VISITOR_STATES }) state!: string;
  @ApiProperty({ type: 'integer' }) corrections!: number;
}

/** `SecurityVisitorEntriesService.list`: `securityPage` with mapped items. */
export class SecurityVisitorEntryPage {
  @ApiProperty({ type: [SecurityVisitorEntryView] })
  data!: SecurityVisitorEntryView[];
  @ApiProperty({ type: Boolean }) has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

/** `incidentSummary` (security-incident-evidence.helper.ts). */
export class SecurityIncidentSummaryView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) incident_type!: string;
  @ApiProperty({ type: String }) severity!: string;
  @ApiProperty({ type: String }) title!: string;
  @ApiProperty({ type: String }) location!: string;
  @ApiProperty({ type: String, format: 'date-time' }) occurred_at!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, nullable: true })
  retention_class!: string | null;
  @ApiProperty({ type: Boolean }) legal_hold!: boolean;
  @ApiProperty({
    type: [String],
    description: 'Always empty: recording contacts no authority',
  })
  external_reports!: string[];
}

/** One typed reference stored on an evidence version. */
export class SecurityIncidentTypedReferenceView {
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) reference!: string;
}

/** The evidence-version `select` of `readEvidence`. */
export class SecurityIncidentEvidenceVersionView {
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) description!: string;
  @ApiProperty({ type: [String] }) persons_involved!: string[];
  @ApiProperty({ type: [String] }) witnesses!: string[];
  @ApiProperty({ type: [SecurityIncidentTypedReferenceView] })
  typed_references!: SecurityIncidentTypedReferenceView[];
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `SecurityIncidentEvidenceService.readEvidence`. */
export class SecurityIncidentEvidenceReadView {
  @ApiProperty({ type: SecurityIncidentSummaryView })
  incident!: SecurityIncidentSummaryView;
  @ApiProperty({ type: String, enum: ['reporter', 'handler', 'reviewer'] })
  reader_role!: string;
  @ApiProperty({ type: SecurityIncidentEvidenceVersionView, nullable: true })
  current!: SecurityIncidentEvidenceVersionView | null;
  @ApiProperty({ type: [SecurityIncidentEvidenceVersionView] })
  versions!: SecurityIncidentEvidenceVersionView[];
}

/** `appendIncidentEvidence` (security-incident-evidence-append.helper.ts). */
export class SecurityIncidentEvidenceAppendView {
  @ApiProperty({ type: String, format: 'uuid' }) incident_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

/** `projectRoundObservation` (graph-security-operations-policy-helper.ts). */
export class SecurityRoundObservationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) round_id!: string;
  @ApiProperty({ type: String }) checkpoint!: string;
  @ApiProperty({ type: String, format: 'date-time' }) captured_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) synced_at!: string;
  @ApiProperty({ type: Boolean }) location_present!: boolean;
  @ApiProperty({ type: Boolean }) late!: boolean;
  @ApiProperty({ type: String }) status!: string;
}

/** `SecurityRoundObservationsService.record` (recorded or reconciled). */
export class SecurityRoundObservationRecordView {
  @ApiProperty({ type: String, enum: ['recorded', 'duplicate_reconciled'] })
  outcome!: string;
  @ApiProperty({ type: SecurityRoundObservationView })
  observation!: SecurityRoundObservationView;
}

/** `roundView` (security-round-observations.helper.ts). */
export class SecurityRoundView {
  @ApiProperty({ type: String, format: 'uuid' }) round_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) window_start!: string;
  @ApiProperty({ type: String, format: 'date-time' }) window_end!: string;
  @ApiProperty({ type: [String] }) required_checkpoints!: string[];
  @ApiProperty({ type: String, enum: ROUND_STATES }) state!: string;
  @ApiProperty({ type: String, description: '"N of M checkpoints observed"' })
  progress!: string;
  @ApiProperty({ type: 'integer' }) observed!: number;
  @ApiProperty({ type: 'integer' }) required!: number;
  @ApiProperty({ type: [String] }) missing!: string[];
  @ApiProperty({ type: [String] }) non_qualifying!: string[];
  @ApiProperty({ type: [SecurityRoundObservationView] })
  observations!: SecurityRoundObservationView[];
}

/** The assignment `select` of `listOwnAssignments`. */
export class SecurityRoundAssignmentView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) round_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) window_start!: string;
  @ApiProperty({ type: String, format: 'date-time' }) window_end!: string;
  @ApiProperty({ type: [String] }) required_checkpoints!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `SecurityRoundObservationsService.listOwnAssignments`: `securityPage`. */
export class SecurityRoundAssignmentPage {
  @ApiProperty({ type: [SecurityRoundAssignmentView] })
  data!: SecurityRoundAssignmentView[];
  @ApiProperty({ type: Boolean }) has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

/**
 * `SecurityIncidentActorsService.change` (its `project`): the actor window
 * added, ended, already active or replayed. `effective_to` is null while open.
 */
export class SecurityIncidentActorChangeView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) incident_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) principal_id!: string;
  @ApiProperty({ type: String, enum: ['handler', 'reviewer'] }) role!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: string | null;
}
