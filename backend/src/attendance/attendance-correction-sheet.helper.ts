import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { effectiveEntry } from './attendance-effective-mark.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { RegisterScope } from './attendance-register-correction.helper';

export async function learnerNames(
  prisma: PrismaService,
  tenantId: string,
  rows: readonly { student_id: string }[],
): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((row) => row.student_id))];
  if (ids.length === 0) return new Map();
  const students = await prisma.students.findMany({
    where: { tenant_id: tenantId, id: { in: ids } },
    select: { id: true, first_name: true, last_name: true },
    take: ids.length,
  });
  return new Map(
    students.map((s) => [s.id, `${s.first_name} ${s.last_name}`.trim()]),
  );
}

/** One keyset page of the register's entries, plus the probe row. */
export function entryPage(
  prisma: PrismaService,
  scope: RegisterScope,
  limit: number,
  cursor?: string,
) {
  return prisma.attendance_entries.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      attendance_record_id: scope.recordId,
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    select: { id: true, student_id: true, status: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
}

/** Each entry as it stands, with the stored mark and every appended version. */
export async function markHistories(
  prisma: PrismaService,
  scope: RegisterScope,
  entries: readonly { id: string; student_id: string; status: string }[],
) {
  const scoped = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    attendance_record_id: scope.recordId,
  };
  const versions = await prisma.attendance_entry_corrections.findMany({
    // prisma-scan-allow-unbounded: the versions of at most one page of marks;
    // a truncated history would show a mark that is not the effective one.
    where: {
      ...scoped,
      attendance_entry_id: { in: entries.map((entry) => entry.id) },
    },
    select: {
      attendance_entry_id: true,
      version_no: true,
      status: true,
      reason: true,
      corrected_at: true,
      organization_id: true,
    },
    orderBy: { version_no: 'asc' },
  });
  const waiting = await prisma.attendance_correction_requests.findMany({
    where: {
      ...scoped,
      student_id: { in: entries.map((entry) => entry.student_id) },
      state: 'pending',
    },
    select: { student_id: true },
    take: Math.max(entries.length, 1),
  });
  const pending = new Set(waiting.map((row) => row.student_id));
  return entries.map((entry) => {
    const own = versions.filter((v) => v.attendance_entry_id === entry.id);
    const latest = own[own.length - 1];
    const { status } = effectiveEntry(
      {
        status: entry.status,
        attendance_entry_corrections: latest ? [latest] : [],
      },
      scope.organizationId,
    );
    return {
      student_id: entry.student_id,
      status,
      version_no: latest?.version_no ?? 1,
      original_status: entry.status,
      pending: pending.has(entry.student_id),
      history: own.map((v) => ({
        version_no: v.version_no,
        status: v.status,
        reason: v.reason,
        corrected_at: v.corrected_at.toISOString(),
      })),
    };
  });
}

/** When the published window closes; null when the school published none. */
export async function windowState(
  days: () => Promise<number>,
  markedAt: Date,
  dayMs: number,
) {
  try {
    const closes = markedAt.getTime() + (await days()) * dayMs;
    return {
      window_closes_at: new Date(closes).toISOString(),
      window_open: Date.now() <= closes,
    };
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED
    ) {
      return { window_closes_at: null, window_open: false };
    }
    throw error;
  }
}
