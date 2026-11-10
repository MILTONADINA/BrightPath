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
 * FR-007: refuses an operation authored against a base older than the current
 * server record. Runs before any write; a missing record is left to the
 * upsert/delete path, which owns create and authorization decisions.
 */
export async function assertOperationBaseCurrent(
  prisma: PrismaService,
  table: SyncableTable,
  id: string,
  tenantId: string,
  baseVersion: string,
): Promise<void> {
  const serverUpdatedAt = await readRecordUpdatedAt(
    prisma,
    table,
    id,
    tenantId,
  );
  if (
    serverUpdatedAt &&
    serverUpdatedAt.getTime() > new Date(baseVersion).getTime()
  ) {
    throw new DomainException(
      ErrorCode.SYNC_BASE_VERSION_STALE,
      'Operation base version is older than the server record',
    );
  }
}
