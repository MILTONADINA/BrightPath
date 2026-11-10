import type { Prisma } from '@prisma/client';
import {
  checkUsableForDecision,
  type BackgroundCheckFact,
} from './recruitment-policy.helper';
import { intentDigest } from './recruitment-requisition-model.helper';

export const CHECK_OPERATION = {
  RECORD: 'check.record',
  DISPUTE: 'check.dispute',
  RESOLVE: 'check.resolve',
} as const;

export type CheckOperation =
  (typeof CHECK_OPERATION)[keyof typeof CHECK_OPERATION];

export const DISPUTE_STATE = {
  NONE: 'none',
  OPEN: 'open',
  UPHELD: 'upheld',
  RESOLVED_ALLOWED: 'resolved_allowed',
} as const;

/** Stored check (the columns the check service reads and writes). */
export interface CheckRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  application_id: string;
  kind: string;
  basis: string;
  source_ref: string;
  verified_source: boolean;
  relevance_note: string;
  dispute_state: string;
  audience: string;
  recorded_by_user_id: string;
  recorded_at: Date;
  dispute_changed_at: Date | null;
}

export function checkIntentDigest(
  operation: CheckOperation,
  targetId: string,
  payload: unknown,
): string {
  return intentDigest(operation, targetId, payload);
}

/** An unknown stored state is treated as an open dispute: the source stays excluded (fail closed). */
function disputeStateOf(value: string): BackgroundCheckFact['disputeState'] {
  switch (value) {
    case DISPUTE_STATE.NONE:
    case DISPUTE_STATE.UPHELD:
    case DISPUTE_STATE.RESOLVED_ALLOWED:
      return value;
    default:
      return DISPUTE_STATE.OPEN;
  }
}

export function toCheckFact(row: CheckRow): BackgroundCheckFact {
  return {
    basis:
      row.basis === 'consent' || row.basis === 'legal_basis' ? row.basis : null,
    verifiedSource: row.verified_source,
    relevanceRecorded: row.relevance_note.trim().length > 0,
    disputeState: disputeStateOf(row.dispute_state),
  };
}

/**
 * The checks that may inform a decision for one application: a basis, a verified
 * source, recorded relevance and no open or upheld dispute (FR-006). Every other
 * check is excluded and only counted. Reads are scoped by tenant and school.
 */
export async function checksForDecision(
  db: Pick<Prisma.TransactionClient, 'recruitment_checks'>,
  tenantId: string,
  organizationId: string,
  applicationId: string,
): Promise<{ usable: CheckRow[]; excluded: number }> {
  const rows = await db.recruitment_checks.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      application_id: applicationId,
    },
    orderBy: { id: 'asc' },
    take: 100,
  });
  const usable = rows.filter(
    (row) => checkUsableForDecision(toCheckFact(row)).ok,
  );
  return { usable, excluded: rows.length - usable.length };
}

export function projectCheck(row: CheckRow) {
  return {
    id: row.id,
    application_id: row.application_id,
    kind: row.kind,
    basis: row.basis,
    source_ref: row.source_ref,
    verified_source: row.verified_source,
    relevance_note: row.relevance_note,
    dispute_state: row.dispute_state,
    audience: row.audience,
    usable_for_decision: checkUsableForDecision(toCheckFact(row)).ok,
    recorded_at: row.recorded_at.toISOString(),
  };
}
