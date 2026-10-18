/**
 * Loan read model (BP-LIBRARY-LOAN-001): the loan view and its tenant- and
 * school-bounded reader, shared by commit and return.
 */
import { NotFoundException } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type LibraryClient,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';

export function viewLibraryLoan(
  row: {
    id: string;
    organization_id: string;
    copy_id: string;
    borrower_type: string;
    borrower_id: string;
    due_on: Date;
    loaned_at: Date;
    returned_at: Date | null;
    return_condition: string | null;
    condition_disputed: boolean;
  },
  duplicate?: boolean,
) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    copy_id: row.copy_id,
    borrower_type: row.borrower_type,
    borrower_id: row.borrower_id,
    due_on: row.due_on.toISOString().slice(0, 10),
    loaned_at: row.loaned_at.toISOString(),
    returned_at: row.returned_at ? row.returned_at.toISOString() : null,
    return_condition: row.return_condition,
    condition_disputed: row.condition_disputed,
    ...(duplicate === undefined ? {} : { duplicate }),
  };
}

/**
 * `duplicate` is set when the caller knows it (the first run of a return); a
 * `{ replayOf }` reproduces it for a retry: the return that recorded the loan
 * holds its own intent, every other intent saw an already-returned loan.
 */
export function readLoan(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
  duplicate?: boolean | { replayOf: string },
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_loans.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw new NotFoundException('Loan not found');
    return viewLibraryLoan(
      row,
      typeof duplicate === 'object'
        ? row.return_intent_id !== duplicate.replayOf
        : duplicate,
    );
  });
}
