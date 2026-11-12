import type { Prisma } from '@prisma/client';

/**
 * FR-004 / BP-AUDIT-ATOMICITY-001: a protected library mutation writes its audit
 * row inside the same transaction as the effect, so a failed audit insert rolls
 * the effect back. Only opaque identifiers, operation names and status values
 * are recorded in `changes`: never borrower names, fine reasons, credentials or
 * diagnostic payloads (BP-GLOBAL-AC-007).
 */
export type LibraryAuditResource =
  | 'LibraryBorrowing'
  | 'LibraryFine'
  | 'LibraryLoss'
  | 'LibraryReservation'
  | 'LibraryTitle'
  | 'LibraryCopy'
  | 'LibraryLicence'
  | 'LibraryFinePolicy'
  | 'LibraryReservationPolicy'
  | 'LibraryFineAppeal';

export async function auditLibraryMutation(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  entry: {
    tenantId: string;
    actorUserId: string | null;
    schoolId: string | null;
    action: 'CREATE' | 'UPDATE';
    resourceType: LibraryAuditResource;
    resourceId: string;
    changes: Record<string, string | boolean>;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.tenantId,
      user_id: entry.actorUserId,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId,
      school_id: entry.schoolId,
      changes: entry.changes,
      status: 'success',
    },
  });
}

/** A loan row and its `LibraryBorrowing` create audit in the caller's transaction. */
export async function createAuditedLibraryLoan(
  tx: Pick<Prisma.TransactionClient, 'audit_logs' | 'library_borrowings'>,
  data: Prisma.library_borrowingsUncheckedCreateInput,
  schoolId: string,
) {
  const loan = await tx.library_borrowings.create({ data });
  await auditLibraryMutation(tx, {
    tenantId: data.tenant_id,
    actorUserId: data.issued_by ?? null,
    schoolId,
    action: 'CREATE',
    resourceType: 'LibraryBorrowing',
    resourceId: loan.id,
    changes: { operation: 'loan' },
  });
  return loan;
}
