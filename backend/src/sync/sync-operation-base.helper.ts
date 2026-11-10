import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { SyncableTable } from './sync-helper.service';

/**
 * Current server updated_at of one record, predicated on tenant and id (Prisma
 * uses service_role and bypasses RLS). Null when the record does not exist.
 */
export async function readRecordUpdatedAt(
  prisma: PrismaService,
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
    case 'clinic_visits':
      row = await prisma.clinic_visits.findFirst({ where, select });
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
 * (SYNC.BASE_VERSION.STALE). A create (no existing record) needs no base; a
 * missing record is otherwise left to the upsert/delete path, which owns create
 * and authorization decisions.
 */
export async function assertOperationBaseCurrent(
  prisma: PrismaService,
  table: SyncableTable,
  id: string,
  tenantId: string,
  baseVersion: string | undefined,
  requireBaseForExisting: boolean,
): Promise<void> {
  const serverUpdatedAt = await readRecordUpdatedAt(
    prisma,
    table,
    id,
    tenantId,
  );
  if (!serverUpdatedAt) return;
  if (baseVersion === undefined) {
    if (!requireBaseForExisting) return;
    throw new DomainException(
      ErrorCode.SYNC_BASE_VERSION_REQUIRED,
      'An update of an existing record must carry base_version',
    );
  }
  if (serverUpdatedAt.getTime() > new Date(baseVersion).getTime()) {
    throw new DomainException(
      ErrorCode.SYNC_BASE_VERSION_STALE,
      'Operation base version is older than the server record',
    );
  }
}
