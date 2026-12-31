import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  effectiveEntry,
  latestCorrection,
  REGISTER_CORRECTIONS,
  type StoredMark,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Keyset page loaders for the named staff preload dataset (US-57.1, FR-001).
 * Every query carries tenant_id AND the one leased school (ADR-006 leaf) or,
 * for party-owned messages, the principal; subjects are the tenant's
 * catalogue (the table has no school column). Pages are ordered by id and
 * bounded by `limit` (<= 100) per collection; one extra row detects more.
 */
export const SYNC_DATASET_COLLECTIONS = [
  'students',
  'classes',
  'subjects',
  'attendance',
  'messages',
] as const;

export type SyncDatasetCollection = (typeof SYNC_DATASET_COLLECTIONS)[number];

export const SYNC_DATASET_PAGE_MAX = 100;
export const SYNC_DATASET_ATTENDANCE_WINDOW_DAYS = 30;

export interface SyncDatasetPartitionScope {
  tenantId: string;
  schoolId: string;
  principalId: string;
  /** Attendance window start fixed at page 1 and carried by the cursor. */
  attendanceSince: Date;
}

/** Per-collection WHERE: tenant AND school (or principal party) predicates. */
export function collectionWhere(
  collection: SyncDatasetCollection,
  s: SyncDatasetPartitionScope,
): Record<string, unknown> {
  switch (collection) {
    case 'students':
      return {
        tenant_id: s.tenantId,
        organization_id: s.schoolId,
        deleted_at: null,
      };
    case 'classes':
      return { tenant_id: s.tenantId, organization_id: s.schoolId };
    case 'subjects':
      return { tenant_id: s.tenantId };
    case 'attendance':
      return {
        tenant_id: s.tenantId,
        students: {
          tenant_id: s.tenantId,
          organization_id: s.schoolId,
          deleted_at: null,
        },
        attendance_records: {
          tenant_id: s.tenantId,
          date: { gte: s.attendanceSince },
          classes: { tenant_id: s.tenantId, organization_id: s.schoolId },
        },
      };
    case 'messages':
      return {
        tenant_id: s.tenantId,
        OR: [
          { sender_id: s.principalId },
          {
            message_recipients: {
              some: { recipient_id: s.principalId, deleted_at: null },
            },
          },
        ],
      };
  }
}

const SELECTS = {
  students: {
    id: true,
    organization_id: true,
    admission_number: true,
    first_name: true,
    last_name: true,
    current_status: true,
    photo_url: true,
    updated_at: true,
  },
  classes: {
    id: true,
    name: true,
    code: true,
    grade_level_id: true,
    academic_year_id: true,
    class_teacher_id: true,
    is_active: true,
    updated_at: true,
  },
  subjects: {
    id: true,
    name: true,
    code: true,
    category: true,
    is_active: true,
    updated_at: true,
  },
  attendance: {
    id: true,
    student_id: true,
    status: true,
    updated_at: true,
    attendance_records: { select: { class_id: true, date: true } },
  },
  messages: {
    id: true,
    sender_id: true,
    subject: true,
    body: true,
    sent_at: true,
    created_at: true,
  },
} as const;

type Delegate = {
  findMany(args: unknown): Promise<Array<Record<string, unknown>>>;
  aggregate(args: unknown): Promise<{
    _count: { _all: number };
    _max: { updated_at: Date | null };
  }>;
};

function delegate(prisma: PrismaService, c: SyncDatasetCollection): Delegate {
  const table = c === 'attendance' ? 'attendance_entries' : c;
  return prisma[table] as unknown as Delegate;
}

/** One keyset page: rows after `after`, at most `limit`, plus a more flag. */
export async function loadCollectionPage(
  prisma: PrismaService,
  c: SyncDatasetCollection,
  scope: SyncDatasetPartitionScope,
  after: string | null,
  limit: number,
): Promise<{ rows: Array<Record<string, unknown>>; more: boolean }> {
  const scoped = collectionWhere(c, scope);
  const where = after ? { AND: [scoped, { id: { gt: after } }] } : scoped;
  const take = limit + 1;
  const rows =
    c === 'attendance'
      ? await attendancePage(prisma, scope.tenantId, where, take)
      : await delegate(prisma, c).findMany({
          where,
          select: SELECTS[c],
          orderBy: { id: 'asc' },
          take,
        });
  return { rows: rows.slice(0, limit), more: rows.length > limit };
}

/** BP-ATTENDANCE-CORRECT-001: a synced mark is the effective mark. */
async function attendancePage(
  prisma: PrismaService,
  tenantId: string,
  where: object,
  take: number,
): Promise<Array<Record<string, unknown>>> {
  const rows = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    delegate(prisma, 'attendance').findMany({
      where,
      orderBy: { id: 'asc' },
      take,
      select: {
        ...SELECTS.attendance,
        organization_id: true,
        attendance_entry_corrections: latestCorrection(tenantId),
      },
    }),
  );
  return rows.map((row) => {
    const entry = row as Record<string, unknown> & StoredMark;
    return flattenAttendance(
      effectiveEntry(entry, entry.organization_id as string | null),
    );
  });
}

function flattenAttendance(
  e: Record<string, unknown>,
): Record<string, unknown> {
  const parent = e.attendance_records as {
    class_id: string | null;
    date: Date;
  };
  return {
    id: e.id,
    student_id: e.student_id,
    class_id: parent.class_id,
    date: parent.date,
    status: e.status,
    updated_at: e.updated_at,
  };
}

export interface SyncDatasetSourceState {
  counts: Record<SyncDatasetCollection, number>;
  /** Digest of every collection's row count and latest updated_at. */
  sourceVersion: string;
}

/**
 * Server-derived source version: a change, insert or delete in any scoped
 * collection changes it, so a cursor minted under another version is a gap.
 */
export async function readSourceState(
  prisma: PrismaService,
  scope: SyncDatasetPartitionScope,
): Promise<SyncDatasetSourceState> {
  const parts = await Promise.all(
    SYNC_DATASET_COLLECTIONS.map(async (c) => {
      const agg = await delegate(prisma, c).aggregate({
        where: collectionWhere(c, scope),
        _count: { _all: true },
        _max: { updated_at: true },
      });
      return [
        c,
        agg._count._all,
        agg._max.updated_at?.toISOString() ?? null,
        ...(c === 'attendance' ? await correctionVersion(prisma, scope) : []),
      ] as const;
    }),
  );
  const counts = Object.fromEntries(parts.map(([c, n]) => [c, n])) as Record<
    SyncDatasetCollection,
    number
  >;
  const sourceVersion = createHash('sha256')
    .update(JSON.stringify(parts), 'utf8')
    .digest('hex')
    .slice(0, 32);
  return { counts, sourceVersion };
}

/**
 * A correction changes a synced mark without touching its entry, so it moves the
 * source version too. Empty when nothing in scope was corrected.
 */
async function correctionVersion(
  prisma: PrismaService,
  scope: SyncDatasetPartitionScope,
): Promise<Array<number | string>> {
  const entries = collectionWhere(
    'attendance',
    scope,
  ) as Prisma.attendance_entriesWhereInput;
  const agg = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    prisma.attendance_entry_corrections.aggregate({
      where: { tenant_id: scope.tenantId, attendance_entries: entries },
      _count: { _all: true },
      _max: { corrected_at: true },
    }),
  );
  const latest = agg._max.corrected_at;
  return latest ? [agg._count._all, latest.toISOString()] : [];
}
