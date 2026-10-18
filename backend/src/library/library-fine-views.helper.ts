/** Fine views helpers split from library-fine-transitions.helper.ts. */
import { NotFoundException } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { formatMinorUnits } from '../common/graph-library-policy-helper';
import {
  type LibraryClient,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';

type ObligationRow = {
  id: string;
  organization_id: string;
  source_kind: string;
  source_id: string;
  borrower_type: string;
  borrower_id: string;
  amount_minor: number; // justified: exact integer minor currency units (FR-009), never a float
  currency: string;
  policy_version: string;
  ledger_ref: string;
  state: string;
  assessed_at: Date;
};

export function viewLibraryFineObligation(row: ObligationRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    source_kind: row.source_kind,
    source_id: row.source_id,
    borrower_type: row.borrower_type,
    borrower_id: row.borrower_id,
    amount: formatMinorUnits(row.amount_minor, row.currency),
    amount_minor: row.amount_minor,
    currency: row.currency,
    policy_version: row.policy_version,
    ledger_ref: row.ledger_ref,
    state: row.state,
    assessed_at: row.assessed_at.toISOString(),
  };
}

export function viewLibraryFineAppeal(row: {
  id: string;
  fine_id: string;
  state: string;
  late: boolean;
  disputed_amount_minor: number; // justified: exact integer minor currency units (FR-009), never a float
  currency: string;
  filed_at: Date;
  decision: string | null;
  decision_reasoning: string | null;
  decided_at: Date | null;
}) {
  return {
    id: row.id,
    fine_id: row.fine_id,
    state: row.state,
    late: row.late,
    disputed_amount: formatMinorUnits(row.disputed_amount_minor, row.currency),
    currency: row.currency,
    filed_at: row.filed_at.toISOString(),
    decision: row.decision,
    decision_reasoning: row.decision_reasoning,
    decided_at: row.decided_at ? row.decided_at.toISOString() : null,
  };
}

export function readObligation(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_fine_obligations.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw new NotFoundException('Fine not found');
    return viewLibraryFineObligation(row);
  });
}

export function readAppeal(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_fine_appeals.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw new NotFoundException('Appeal not found');
    return viewLibraryFineAppeal(row);
  });
}
