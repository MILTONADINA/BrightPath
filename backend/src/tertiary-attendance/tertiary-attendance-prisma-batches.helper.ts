import {
  Prisma,
  type PrismaClient,
  type course_session_batches,
} from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
  TertiaryAttendanceBatchDraft,
} from './tertiary-attendance-store.port';
import {
  conflict,
  notFound,
  same,
} from './tertiary-attendance-prisma-values.helper';
import {
  batchSessions,
  storedForm,
} from './tertiary-attendance-prisma-session-rows.helper';

export function scopeWhere(scope: TertiaryAttendanceScope) {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}

export function committedBatch(row: course_session_batches) {
  return {
    batchId: row.id,
    idempotencyKey: row.idempotency_key,
    offeringId: row.offering_id,
    periodId: row.period_id,
    timetableVersion: row.timetable_version,
    payloadDigest: row.payload_digest,
  };
}

export async function staffAssignmentFacts(
  db: Pick<PrismaClient, 'tertiary_lecturer_assignments'>,
  scope: TertiaryAttendanceScope,
  staffAssignmentId: string,
) {
  const row = await db.tertiary_lecturer_assignments.findFirst({
    where: { ...scopeWhere(scope), id: staffAssignmentId },
  });
  return row
    ? {
        staffId: row.staff_id,
        offeringId: row.offering_id,
        effectiveFromIso: row.started_at.toISOString(),
        effectiveToIso: row.ended_at?.toISOString() ?? null,
        active: row.ended_at === null,
      }
    : null;
}

/** Internal persistence only: callers must validate current source versions first. */
export class PrismaTertiaryAttendanceBatches implements Pick<
  TertiaryAttendanceStore,
  'findBatchByKey' | 'staffAssignment' | 'createDraftBatch' | 'findBatch'
> {
  constructor(private readonly db: PrismaClient) {}

  async findBatchByKey(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    idempotencyKey: string,
  ) {
    const row = await this.db.course_session_batches.findFirst({
      where: {
        ...scopeWhere(scope),
        offering_id: offeringId,
        idempotency_key: idempotencyKey,
      },
    });
    return row ? committedBatch(row) : null;
  }

  staffAssignment(scope: TertiaryAttendanceScope, staffAssignmentId: string) {
    return staffAssignmentFacts(this.db, scope, staffAssignmentId);
  }

  async findBatch(scope: TertiaryAttendanceScope, batchId: string) {
    const row = await this.db.course_session_batches.findFirst({
      where: { ...scopeWhere(scope), id: batchId },
    });
    if (!row) return null;
    return {
      ...committedBatch(row),
      status:
        row.publication_version === null
          ? ('draft' as const)
          : ('published' as const),
      sessions: await batchSessions(this.db, scope, row.id),
    };
  }

  async createDraftBatch(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    draft: TertiaryAttendanceBatchDraft,
  ) {
    if (offeringId !== draft.offeringId || draft.sessions.length === 0)
      conflict();
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);
        // Serializes draft identity on an existing, explicitly scoped root. No global lock.
        const roots = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.course_offerings WHERE tenant_id=${scope.tenantId}::uuid
        AND organization_id=${scope.organizationId}::uuid AND id=${offeringId}::uuid FOR UPDATE`);
        if (roots.length !== 1) notFound();
        const existing = await tx.course_session_batches.findFirst({
          where: {
            ...scopeWhere(scope),
            offering_id: offeringId,
            idempotency_key: draft.idempotencyKey,
          },
        });
        if (existing) {
          if (
            existing.intent_id !== draft.intentId ||
            existing.created_by !== draft.createdBy ||
            existing.period_id !== draft.periodId ||
            existing.timetable_version !== draft.timetableVersion ||
            existing.payload_digest !== draft.payloadDigest ||
            !same(
              await batchSessions(tx, scope, existing.id),
              draft.sessions.map(storedForm),
            )
          )
            conflict();
          return committedBatch(existing);
        }
        const period = await tx.tertiary_academic_period_versions.findFirst({
          where: {
            ...scopeWhere(scope),
            id: draft.periodId,
          },
          select: { id: true },
        });
        if (!period) notFound();
        const batch = await tx.course_session_batches.create({
          data: {
            ...scopeWhere(scope),
            offering_id: offeringId,
            period_id: draft.periodId,
            timetable_version: draft.timetableVersion,
            idempotency_key: draft.idempotencyKey,
            intent_id: draft.intentId,
            payload_digest: draft.payloadDigest,
            created_by: draft.createdBy,
          },
        });
        for (const [position, session] of draft.sessions.entries()) {
          const v = session.version;
          if (
            v.offeringId !== offeringId ||
            v.periodId !== draft.periodId ||
            v.timetableVersion !== draft.timetableVersion
          )
            conflict();
          const assignment = await tx.tertiary_lecturer_assignments.findFirst({
            where: {
              ...scopeWhere(scope),
              id: session.staffAssignmentId,
              offering_id: offeringId,
              staff_id: v.staffId,
              started_at: { lte: new Date(v.startsAtIso) },
              OR: [
                { ended_at: null },
                { ended_at: { gte: new Date(v.endsAtIso) } },
              ],
            },
            select: { id: true },
          });
          if (!assignment) notFound();
          const stored = await tx.course_sessions.create({
            data: {
              ...scopeWhere(scope),
              batch_id: batch.id,
              batch_position: position,
              offering_id: offeringId,
              period_id: draft.periodId,
              session_kind: session.sessionKind,
              starts_at: new Date(v.startsAtIso),
              ends_at: new Date(v.endsAtIso),
              timezone: v.timezone,
              calendar_version: v.calendarVersion,
              staff_assignment_id: session.staffAssignmentId,
              room_id: v.roomId,
              staff_id: v.staffId,
              timetable_version: v.timetableVersion,
              lifecycle_version: 1,
            },
          });
          await tx.course_session_versions.create({
            data: {
              ...scopeWhere(scope),
              session_id: stored.id,
              version: 1,
              state: 'draft',
              changed_by: draft.createdBy,
            },
          });
        }
        await auditTertiary(
          tx,
          { ...scope, userId: draft.createdBy },
          'tertiary_attendance.batch.drafted',
          'course_session_batches',
          batch.id,
          { batch_id: batch.id },
        );
        return committedBatch(batch);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
