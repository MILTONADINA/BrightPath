import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { SyncableTable } from './sync-helper.service';
import { isStoredVersion } from './sync-upsert.helpers';

/**
 * Current server updated_at of one record, predicated on tenant and id (Prisma
 * uses service_role and bypasses RLS). Null when the record does not exist. The
 * caller has already confirmed the record's school is inside the actor's scope.
 */
export async function readRecordUpdatedAt(
  prisma: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
): Promise<Date | null> {
  const where = { id, tenant_id: tenantId };
  const select = { updated_at: true } as const;
  let row: { updated_at: Date } | null;
  switch (table) {
    case 'attendance_records':
      row = await prisma.attendance_records.findFirst({ where, select });
      break;
    case 'grades':
      row = await prisma.grades.findFirst({ where, select });
      break;
    case 'security_rounds':
      row = await prisma.security_rounds.findFirst({ where, select });
      break;
    case 'students':
      row = await prisma.students.findFirst({ where, select });
      break;
    case 'classes':
      row = await prisma.classes.findFirst({ where, select });
      break;
  }
  return row?.updated_at ?? null;
}

/**
 * FR-007 / CTO 09:18: an operation that targets an existing record must carry
 * base_version (refused with SYNC.BASE_VERSION.REQUIRED when absent) and must
 * not be authored against a base older than the current server record
 * (SYNC.BASE_VERSION.STALE, which names the server version so the refusal can
 * be answered in the FR-021 shape). A create (no existing record) needs no
 * base. Callers run the school-scope check BEFORE this one, so neither answer
 * is an oracle for a record in another school.
 */
export async function assertOperationBaseCurrent(
  prisma: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
  baseVersion: string | undefined,
  requireBaseForExisting: boolean,
): Promise<void> {
  assertBaseCurrentAgainst(
    await readRecordUpdatedAt(prisma, table, id, tenantId),
    id,
    baseVersion,
    requireBaseForExisting,
  );
}

/**
 * The same answer for a server version already read (null: no record). The
 * intents path reads the version before dispatch but answers only once the
 * table's authorization has admitted the caller (sync-target-admitted).
 */
export function assertBaseCurrentAgainst(
  serverUpdatedAt: Date | null,
  id: string,
  baseVersion: string | undefined,
  requireBaseForExisting: boolean,
): void {
  if (!serverUpdatedAt) return;
  if (baseVersion === undefined) {
    if (!requireBaseForExisting) return;
    throw new DomainException(
      ErrorCode.SYNC_BASE_VERSION_REQUIRED,
      'An update of an existing record must carry base_version',
      { server_id: id, server_updated_at: serverUpdatedAt.toISOString() },
    );
  }
  if (serverUpdatedAt.getTime() > new Date(baseVersion).getTime()) {
    throw new DomainException(
      ErrorCode.SYNC_BASE_VERSION_STALE,
      'Operation base version is older than the server record',
      { server_id: id, server_updated_at: serverUpdatedAt.toISOString() },
    );
  }
}

/**
 * FR-032: a delete needs more than an update's base check: the base must be the
 * exact stored version. A later or unreadable base is answered as a stale one.
 * A missing base is left to the check above.
 */
export function assertDeleteBaseIsStoredVersion(
  serverUpdatedAt: Date | null,
  id: string,
  baseVersion: string | undefined,
): void {
  if (!serverUpdatedAt || isStoredVersion(serverUpdatedAt, baseVersion)) return;
  throw new DomainException(
    ErrorCode.SYNC_BASE_VERSION_STALE,
    'Delete base version is not the stored version of the server record',
    { server_id: id, server_updated_at: serverUpdatedAt.toISOString() },
  );
}

/**
 * The server version of a conflicted record, tenant-scoped, for the FR-021
 * result. Withdrawn grades are returned as stored (with their withdrawn state);
 * tenant_id is never echoed. Tables without a conflict read return null.
 */
export async function readConflictServerRecord(
  prisma: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
): Promise<Record<string, unknown> | null> {
  const where = { id, tenant_id: tenantId };
  let row: Record<string, unknown> | null = null;
  if (table === 'attendance_records') {
    row = await prisma.attendance_records.findFirst({
      where,
      include: {
        attendance_entries: {
          select: {
            student_id: true,
            status: true,
            notes: true,
            updated_at: true,
          },
        },
      },
    });
  } else if (table === 'grades') {
    row = await prisma.grades.findFirst({ where });
  }
  if (!row) return null;
  const { tenant_id: _tenant, ...safe } = row;
  return safe;
}
