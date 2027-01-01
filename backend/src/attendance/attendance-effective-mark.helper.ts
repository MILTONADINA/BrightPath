// BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 10-14). The
// EFFECTIVE mark of an entry is its highest correction version when one exists,
// else the stored status. This is the one place that rule is written: every
// reader of `attendance_entries.status` goes through it, and the census spec
// beside this file refuses a new reader that does not.
//
// Callers put their query inside
// `requireAppliedSchema(...REGISTER_CORRECTIONS, ...)`: a read that cannot see
// the corrections answers a named 503, never the stored mark (rule 14).
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  REGISTER_CORRECTIONS_FEATURE,
  REGISTER_CORRECTIONS_MIGRATION,
} from './attendance-register-correction.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

export const REGISTER_CORRECTIONS = [
  REGISTER_CORRECTIONS_FEATURE,
  REGISTER_CORRECTIONS_MIGRATION,
] as const;

/** Relation arguments that load an entry's correction versions, newest first. */
export function latestCorrection(tenantId: string) {
  return {
    where: { tenant_id: tenantId },
    orderBy: { version_no: 'desc' },
    select: { status: true, organization_id: true, corrected_at: true },
  } satisfies Prisma.attendance_entries$attendance_entry_correctionsArgs;
}

/** What a reader that needs only the mark loads of each entry. */
export function selectMarks(tenantId: string) {
  return {
    select: {
      status: true,
      attendance_entry_corrections: latestCorrection(tenantId),
    },
  };
}

export interface StoredMark {
  status: string;
  updated_at?: Date;
  attendance_entry_corrections?: {
    status: string;
    organization_id: string;
    corrected_at: Date;
  }[];
}

/** An entry as readers see it. `original_status` marks a corrected entry. */
export type EffectiveMark<E> = Omit<E, 'attendance_entry_corrections'> & {
  status: string;
  original_status?: string;
};

/** Only a version recorded for the entry's own school applies to it. */
export function effectiveEntry<E extends StoredMark>(
  entry: E,
  schoolId: string | null,
): EffectiveMark<E> {
  const { attendance_entry_corrections: versions, ...stored } = entry;
  const latest = versions?.find((v) => v.organization_id === schoolId);
  if (!latest) return stored;
  const changed = stored.updated_at && latest.corrected_at > stored.updated_at;
  return {
    ...stored,
    status: latest.status,
    original_status: entry.status,
    // A copy held by a client learns from this that the mark changed.
    ...(changed ? { updated_at: latest.corrected_at } : {}),
  };
}

export function effectiveRegister<
  R extends {
    organization_id: string | null;
    attendance_entries: StoredMark[];
  },
>(register: R) {
  const entries: R['attendance_entries'][number][] | undefined =
    register.attendance_entries;
  // No entries loaded means no mark in the answer, so nothing to translate.
  if (!entries) return register;
  return {
    ...register,
    attendance_entries: entries.map((entry) =>
      effectiveEntry(entry, register.organization_id),
    ),
  };
}

export function correctedMarkConflict(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    'This mark has a correction; change it through the correction operation',
  );
}

/**
 * Rule 13, for every in-place write of an existing mark: false leaves the stored
 * status alone (the write names the effective mark), and a different mark on a
 * corrected entry is refused.
 */
export function writesStoredMark(
  existing: { status: string; original_status?: string },
  incoming: string,
): boolean {
  if (existing.original_status === undefined) return true;
  if (incoming !== existing.status) throw correctedMarkConflict();
  return false;
}

/** The row a write returned, reported with the effective mark read before it. */
export function writtenEntry<E extends { status: string }>(
  saved: E,
  prior?: { status: string; original_status?: string },
) {
  if (prior?.original_status === undefined) return saved;
  return { ...saved, status: prior.status, original_status: saved.status };
}

/** A counted mark that a correction moved from one status to another. */
export interface MarkShift {
  student_id: string;
  from: string;
  to: string;
}

const SHIFT_PAGE = 1000;

/**
 * The difference between stored and effective marks inside `where`, for readers
 * that aggregate the stored column in the database. A corrected entry's stored
 * status is immutable, so the two reads cannot disagree about it. `where` must
 * not filter on status.
 */
export async function correctedMarkShifts(
  db: Pick<Prisma.TransactionClient, 'attendance_entries'>,
  tenantId: string,
  where: Prisma.attendance_entriesWhereInput,
): Promise<MarkShift[]> {
  const shifts: MarkShift[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
      db.attendance_entries.findMany({
        where: {
          AND: [
            where,
            {
              tenant_id: tenantId,
              attendance_entry_corrections: { some: { tenant_id: tenantId } },
            },
            after ? { id: { gt: after } } : {},
          ],
        },
        select: {
          id: true,
          student_id: true,
          status: true,
          organization_id: true,
          attendance_entry_corrections: latestCorrection(tenantId),
        },
        orderBy: { id: 'asc' },
        take: SHIFT_PAGE,
      }),
    );
    assertMaterializationWithinLimit(
      shifts.length,
      page.length,
      'Corrected attendance marks',
    );
    for (const row of page) {
      const { status } = effectiveEntry(row, row.organization_id);
      if (status !== row.status) {
        shifts.push({
          student_id: row.student_id,
          from: row.status,
          to: status,
        });
      }
    }
    if (page.length < SHIFT_PAGE) return shifts;
    after = page[page.length - 1].id;
  }
}

/** A stored count of one status, moved to the effective count. */
export function effectiveCount(
  stored: number,
  shifts: readonly MarkShift[],
  status: string,
): number {
  return shifts.reduce(
    (count, shift) =>
      count + Number(shift.to === status) - Number(shift.from === status),
    stored,
  );
}

export interface MarkGroup {
  status: string;
  /** Set when the counts are grouped by learner as well. */
  student_id?: string;
  marks: number;
}

/** Stored counts by status (and learner), moved to effective counts. */
export function effectiveGroups(
  stored: readonly MarkGroup[],
  shifts: readonly MarkShift[],
): MarkGroup[] {
  const byLearner = stored.some((group) => group.student_id !== undefined);
  const groups = new Map<string, MarkGroup>();
  const add = (group: MarkGroup) => {
    const key = `${group.student_id ?? ''}|${group.status}`;
    const marks = (groups.get(key)?.marks ?? 0) + group.marks;
    groups.set(key, { ...group, marks });
  };
  stored.forEach(add);
  for (const { student_id, from, to } of shifts) {
    const learner = byLearner ? { student_id } : {};
    add({ ...learner, status: from, marks: -1 });
    add({ ...learner, status: to, marks: 1 });
  }
  return [...groups.values()].filter((group) => group.marks > 0);
}

/** The effective mark of `attendance_entries AS <alias>` in raw SQL. */
export function effectiveMarkSql(alias: 'e' | 'ae'): Prisma.Sql {
  // Two literal fragments: an identifier cannot be a bound parameter, and raw
  // splicing stays on the closed allowlist this file is not on.
  if (alias === 'e') {
    return Prisma.sql`COALESCE((
      SELECT c.status FROM public.attendance_entry_corrections c
      WHERE c.tenant_id = e.tenant_id
        AND c.organization_id = e.organization_id
        AND c.attendance_entry_id = e.id
      ORDER BY c.version_no DESC
      LIMIT 1
    ), e.status)`;
  }
  return Prisma.sql`COALESCE((
    SELECT c.status FROM public.attendance_entry_corrections c
    WHERE c.tenant_id = ae.tenant_id
      AND c.organization_id = ae.organization_id
      AND c.attendance_entry_id = ae.id
    ORDER BY c.version_no DESC
    LIMIT 1
  ), ae.status)`;
}
