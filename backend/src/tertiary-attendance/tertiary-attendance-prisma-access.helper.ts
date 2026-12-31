import { Prisma, type PrismaClient } from '@prisma/client';
import { canonicalJson } from '../attendance/attendance-intent.helper';
import type { TertiaryAttendanceScope } from './tertiary-attendance-store.port';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import { notFound } from './tertiary-attendance-prisma-values.helper';
import type { AttendancePolicyFamily } from './tertiary-attendance-policy.helper';
import { attendanceReceiptDigest } from './tertiary-attendance-receipt-digest.helper';

/**
 * Shared reads for the course-attendance adapter. The database role bypasses row
 * security, so every statement here carries tenant and school predicates.
 */
export type AttendanceTx = Prisma.TransactionClient;

/** One transaction in UTC: the pg adapter sends instants without an offset. */
export function attendanceTransaction<T>(
  db: PrismaClient,
  run: (tx: AttendanceTx) => Promise<T>,
): Promise<T> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);
      return run(tx);
    },
    { isolationLevel: 'ReadCommitted' },
  );
}

export interface LockedSession {
  id: string;
  offering_id: string;
  period_id: string;
  session_kind: string;
  timezone: string;
  calendar_version: string;
  starts_at: Date;
  ends_at: Date;
  roster_version: number;
  policy_version: number;
  base_version: number;
  state: string | null;
}

/** Locks the scoped session; absent and foreign sessions are the same "Not found". */
export async function lockSession(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  sessionId: string,
): Promise<LockedSession> {
  const rows = await tx.$queryRaw<LockedSession[]>(Prisma.sql`
    SELECT s.id, s.offering_id, s.period_id, s.session_kind, s.timezone,
      s.calendar_version, s.starts_at, s.ends_at, s.roster_version,
      s.policy_version, s.base_version,
      (SELECT v.state FROM public.course_session_versions v
        WHERE v.tenant_id = ${scope.tenantId}::uuid
          AND v.organization_id = ${scope.organizationId}::uuid
          AND v.session_id = s.id AND v.version = s.lifecycle_version) AS state
    FROM public.course_sessions s
    WHERE s.tenant_id = ${scope.tenantId}::uuid
      AND s.organization_id = ${scope.organizationId}::uuid
      AND s.id = ${sessionId}::uuid
    FOR UPDATE OF s`);
  if (rows.length !== 1) notFound();
  return rows[0];
}

/**
 * The one authoring relationship: the current assignment of this session. With
 * `lock`, inside a write transaction, neither it nor the staff record can change
 * before commit.
 */
export async function isAssignedLecturer(
  tx: Pick<AttendanceTx, '$queryRaw'>,
  scope: TertiaryAttendanceScope,
  sessionId: string,
  actorId: string,
  lock = false,
): Promise<boolean> {
  const share = lock ? Prisma.sql`FOR SHARE OF a, st` : Prisma.empty;
  const rows = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT s.id FROM public.course_sessions s
    JOIN public.tertiary_lecturer_assignments a
      ON a.tenant_id = ${scope.tenantId}::uuid
      AND a.organization_id = ${scope.organizationId}::uuid
      AND a.id = s.staff_assignment_id AND a.offering_id = s.offering_id
      AND a.ended_at IS NULL
    JOIN public.staff st ON st.tenant_id = ${scope.tenantId}::uuid
      AND st.organization_id = ${scope.organizationId}::uuid
      AND st.id = a.staff_id AND st.deleted_at IS NULL
      AND st.user_id = ${actorId}::uuid
    WHERE s.tenant_id = ${scope.tenantId}::uuid
      AND s.organization_id = ${scope.organizationId}::uuid
      AND s.id = ${sessionId}::uuid ${share}`);
  return rows.length === 1;
}

/**
 * True when the caller holds a current assignment on the offering for EVERY one
 * of the named assignments. No names means nothing is held.
 */
export async function holdsStaffAssignments(
  tx: Pick<AttendanceTx, '$queryRaw'>,
  scope: TertiaryAttendanceScope,
  offeringId: string,
  staffAssignmentIds: readonly string[],
  actorId: string,
): Promise<boolean> {
  const ids = [...new Set(staffAssignmentIds.map((id) => id.toLowerCase()))];
  if (ids.length === 0) return false;
  const rows = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT a.id FROM public.tertiary_lecturer_assignments a
    JOIN public.staff st ON st.tenant_id = ${scope.tenantId}::uuid
      AND st.organization_id = ${scope.organizationId}::uuid
      AND st.id = a.staff_id AND st.deleted_at IS NULL
      AND st.user_id = ${actorId}::uuid
    WHERE a.tenant_id = ${scope.tenantId}::uuid
      AND a.organization_id = ${scope.organizationId}::uuid
      AND a.offering_id = ${offeringId}::uuid AND a.ended_at IS NULL
      AND a.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`);
  return rows.length === ids.length;
}

export interface RosterMember {
  learner_id: string;
  profile_id: string | null;
  unit_key: string;
  registered_kinds: string[];
  exempt_item_ids: string[];
  accommodated_item_ids: string[];
}

/**
 * Current snapshot, narrowed to learners registered for THIS session's kind who
 * still hold a reserved seat in the offering.
 */
export async function rosterMembers(
  tx: Pick<AttendanceTx, '$queryRaw'>,
  scope: TertiaryAttendanceScope,
  sessionId: string,
): Promise<RosterMember[]> {
  return tx.$queryRaw<RosterMember[]>(Prisma.sql`
    SELECT e.learner_id, st.profile_id, e.unit_key, e.registered_kinds,
      e.exempt_item_ids, e.accommodated_item_ids
    FROM public.course_sessions s
    JOIN public.course_session_roster_entries e
      ON e.tenant_id = ${scope.tenantId}::uuid
      AND e.organization_id = ${scope.organizationId}::uuid
      AND e.session_id = s.id AND e.roster_version = s.roster_version
      AND s.session_kind = ANY(e.registered_kinds)
    JOIN public.students st ON st.tenant_id = ${scope.tenantId}::uuid
      AND st.organization_id = ${scope.organizationId}::uuid
      AND st.id = e.learner_id AND st.deleted_at IS NULL
    WHERE s.tenant_id = ${scope.tenantId}::uuid
      AND s.organization_id = ${scope.organizationId}::uuid
      AND s.id = ${sessionId}::uuid
      AND EXISTS (SELECT 1 FROM public.tertiary_course_reservations r
        WHERE r.tenant_id = ${scope.tenantId}::uuid
          AND r.organization_id = ${scope.organizationId}::uuid
          AND r.offering_id = s.offering_id AND r.student_id = e.learner_id
          AND r.outcome = 'reserved')
    ORDER BY e.learner_id`);
}

/** The exact policy version pinned on the session, never today's current one. */
export async function pinnedPolicy(
  tx: Pick<
    AttendanceTx,
    'course_session_policy_pins' | 'tertiary_policy_versions'
  >,
  scope: TertiaryAttendanceScope,
  sessionId: string,
  family: AttendancePolicyFamily,
) {
  const pin = await tx.course_session_policy_pins.findFirst({
    where: { ...scopeWhere(scope), session_id: sessionId, family },
  });
  if (!pin) return null;
  const row = await tx.tertiary_policy_versions.findFirst({
    where: {
      ...scopeWhere(scope),
      id: pin.policy_id,
      version_no: pin.policy_version,
      policy_kind: family,
    },
  });
  return row
    ? { policyId: row.id, version: row.version_no, body: row.body }
    : null;
}

export interface AttendanceOperation {
  readonly operation: string;
  readonly resourceId: string;
  readonly actorId: string;
  readonly intentId: string;
  readonly idempotencyKey: string;
  /** Request content that must be identical on a replay (no server clocks). */
  readonly content: unknown;
  /** Content holds free text: the receipt keeps its keyed digest only. */
  readonly keyed?: boolean;
}

/** What the receipt stores, and a replay must equal. */
function receiptDigest(op: AttendanceOperation): string {
  const canonical = canonicalJson(op.content);
  return op.keyed ? attendanceReceiptDigest(canonical) : canonical;
}

/** What a replay answers with, as the receipt columns hold it. */
export interface ReceiptResult {
  readonly resultId?: string;
  readonly resultVersion?: number;
  readonly resultReceivedAt?: Date;
}

export interface StoredReceiptResult {
  readonly result_id: string | null;
  readonly result_version: number | null;
  readonly result_received_at: Date | null;
}

export type ReceiptLookup =
  | { status: 'none' }
  | { status: 'replay'; result: StoredReceiptResult }
  | { status: 'different' };

export async function findReceipt(
  tx: Pick<AttendanceTx, 'course_attendance_receipts'>,
  scope: TertiaryAttendanceScope,
  op: AttendanceOperation,
): Promise<ReceiptLookup> {
  // Computed first: with no digest key the write is refused before it starts.
  const digest = receiptDigest(op);
  const row = await tx.course_attendance_receipts.findFirst({
    where: {
      ...scopeWhere(scope),
      operation: op.operation,
      OR: [{ intent_id: op.intentId }, { idempotency_key: op.idempotencyKey }],
    },
  });
  if (!row) return { status: 'none' };
  return row.resource_id === op.resourceId &&
    row.actor_id === op.actorId &&
    row.intent_id === op.intentId &&
    row.idempotency_key === op.idempotencyKey &&
    row.payload_digest === digest
    ? { status: 'replay', result: row }
    : { status: 'different' };
}

export async function writeReceipt(
  tx: Pick<AttendanceTx, 'course_attendance_receipts'>,
  scope: TertiaryAttendanceScope,
  op: AttendanceOperation,
  result: ReceiptResult,
  digest: string = receiptDigest(op),
): Promise<void> {
  await tx.course_attendance_receipts.create({
    data: {
      ...scopeWhere(scope),
      operation: op.operation,
      resource_id: op.resourceId,
      actor_id: op.actorId,
      intent_id: op.intentId,
      idempotency_key: op.idempotencyKey,
      payload_digest: digest,
      result_id: result.resultId,
      result_version: result.resultVersion,
      result_received_at: result.resultReceivedAt,
    },
  });
}

/** A missing column is a corrupt receipt. */
export function receiptId(result: StoredReceiptResult): string {
  return result.result_id ?? notFound();
}

export function receiptVersion(result: StoredReceiptResult): number {
  return result.result_version ?? notFound();
}

export function receiptReceivedAtIso(result: StoredReceiptResult): string {
  return result.result_received_at?.toISOString() ?? notFound();
}
