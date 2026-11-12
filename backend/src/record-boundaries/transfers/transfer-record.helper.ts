import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * BP-TRANSFER-INTERNAL-001 record shape, states, packet and write surface
 * (FR-035, FR-036; BLUEPRINT 7.5).
 */

export const INTERNAL_TRANSFERS_MIGRATION =
  '20261112071509_31_record_boundary_records.sql';

export type TransferState =
  | 'requested'
  | 'source_approved'
  | 'source_refused'
  | 'destination_accepted'
  | 'destination_refused';

/**
 * States that still hold the learner's one open transfer. `destination_accepted`
 * stays open: effective handover, source closure and destination enrolment are
 * later distinct states (BLUEPRINT 7.5) and are not represented yet.
 */
export const TRANSFER_OPEN_STATES: readonly TransferState[] = Object.freeze([
  'requested',
  'source_approved',
  'destination_accepted',
]);

export interface InternalTransferRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  destination_organization_id: string;
  learner_id: string;
  effective_date: Date;
  state: string;
  requested_by: string;
  request_intent_id: string;
  request_digest: string;
  source_decision: string | null;
  source_decided_by: string | null;
  source_decided_at: Date | null;
  source_reason: string | null;
  source_intent_id: string | null;
  source_digest: string | null;
  destination_decision: string | null;
  destination_decided_by: string | null;
  destination_decided_at: Date | null;
  destination_reason: string | null;
  destination_intent_id: string | null;
  destination_digest: string | null;
  created_at: Date;
}

/**
 * The approved packet: the ONLY fields that cross to the destination school.
 * They are references and dates, never profile data. OWNER decision pending on
 * any further field (evidence, accommodation, placement): until a signed
 * target-profile policy names one, nothing else crosses (BLUEPRINT 7.5).
 */
export const TRANSFER_PACKET_FIELDS = Object.freeze([
  'id',
  'learner_id',
  'source_organization_id',
  'destination_organization_id',
  'effective_date',
  'state',
  'source_decision',
  'destination_decision',
] as const);

/** Additional learner fields approved to cross. Empty until the owner decides. */
export const TRANSFER_PACKET_APPROVED_LEARNER_FIELDS: readonly string[] =
  Object.freeze([]);

export type TransferPacket = Record<
  (typeof TRANSFER_PACKET_FIELDS)[number],
  string | null
>;

/** What the destination school (and every caller) sees: the packet only. */
export function transferPacket(row: InternalTransferRow): TransferPacket {
  return {
    id: row.id,
    learner_id: row.learner_id,
    source_organization_id: row.organization_id,
    destination_organization_id: row.destination_organization_id,
    effective_date: row.effective_date.toISOString().slice(0, 10),
    state: row.state,
    source_decision: row.source_decision,
    destination_decision: row.destination_decision,
  };
}

/**
 * The source school's view adds its own decision record. The source reason
 * never reaches the destination: it can describe debt or conduct (FR-036).
 */
export function transferSourceView(row: InternalTransferRow) {
  return {
    ...transferPacket(row),
    requested_by: row.requested_by,
    source_decided_by: row.source_decided_by,
    source_decided_at: row.source_decided_at?.toISOString() ?? null,
    source_reason: row.source_reason,
    destination_decided_at: row.destination_decided_at?.toISOString() ?? null,
    created_at: row.created_at.toISOString(),
  };
}

/** The destination school's view adds only its own decision record. */
export function transferDestinationView(row: InternalTransferRow) {
  return {
    ...transferPacket(row),
    destination_decided_by: row.destination_decided_by,
    destination_decided_at: row.destination_decided_at?.toISOString() ?? null,
    destination_reason: row.destination_reason,
  };
}

/**
 * Every (delegate, method) the transfer transactions may write. A transfer never
 * writes the learner, guardian, payer, finance, conduct or role tables: source
 * history stays where it is and no ambient authority or grant is created
 * (FR-035, FR-036).
 */
export const TRANSFER_WRITE_SURFACE: ReadonlyArray<
  readonly [delegate: string, method: string]
> = Object.freeze([
  ['internal_transfers', 'create'],
  ['internal_transfers', 'updateMany'],
  ['audit_logs', 'create'],
] as const);

export function transferStateConflict(): DomainException {
  return new DomainException(
    ErrorCode.TRANSFER_STATE_CONFLICT,
    'The transfer is no longer waiting for this decision',
  );
}

export function transferAlreadyOpen(): DomainException {
  return new DomainException(
    ErrorCode.TRANSFER_ALREADY_OPEN,
    'This learner already has an open transfer',
  );
}

/** The state a decision moves the transfer to. */
export function nextState(
  side: 'source' | 'destination',
  decision: string,
): TransferState {
  if (side === 'source') {
    return decision === 'approve' ? 'source_approved' : 'source_refused';
  }
  return decision === 'accept' ? 'destination_accepted' : 'destination_refused';
}
