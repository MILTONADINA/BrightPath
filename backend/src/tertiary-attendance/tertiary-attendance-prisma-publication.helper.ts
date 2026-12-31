import { Prisma, type PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import {
  supersedePublication,
  visiblePublication,
  type PublicationVersion,
} from './tertiary-attendance-batch.helper';
import type {
  TertiaryAttendanceKeysetPage,
  TertiaryAttendancePublicationCommit,
  TertiaryAttendancePublishedSessionRow,
  TertiaryAttendanceScope,
  TertiaryAttendanceSessionListQuery,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import {
  assertPublisherHoldsBatch,
  assertSupersedesOnlyOwn,
} from './tertiary-attendance-prisma-lecturer.helper';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import { publicationLineage } from './tertiary-attendance-prisma-reads.helper';
import {
  sessionVersion,
  type SessionColumns,
} from './tertiary-attendance-prisma-session-rows.helper';
import {
  ATTENDANCE_POLICY_FAMILIES,
  policyUnavailable,
  type AttendancePolicyFamily,
} from './tertiary-attendance-policy.helper';
import { assertPublicationSources } from './tertiary-attendance-prisma-publication-sources.helper';
import {
  attendanceTransaction,
  writeReceipt,
  type AttendanceTx,
} from './tertiary-attendance-prisma-access.helper';
import {
  conflict,
  notFound,
  same,
} from './tertiary-attendance-prisma-values.helper';
import { wholeOrRefuse } from './tertiary-attendance-ceiling.helper';
import { TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS } from './dto/session-batch.dto';

interface PublishedRow extends SessionColumns {
  session_id: string;
  batch_id: string;
  publication_version: number;
  state: string;
}

interface PolicyPin {
  family: AttendancePolicyFamily;
  policyId: string;
  version: number;
}

/**
 * Every family the institution has published and that is effective now. FR-002:
 * without an in-force attendance policy nothing is published.
 */
async function inForcePolicies(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
) {
  const now = new Date();
  const pins: PolicyPin[] = [];
  for (const family of ATTENDANCE_POLICY_FAMILIES) {
    const row = await tx.tertiary_policy_versions.findFirst({
      where: {
        ...scopeWhere(scope),
        policy_kind: family,
        status: 'published',
      },
    });
    if (!row) continue;
    const effective = await tx.attendance_policy_publications.findFirst({
      where: {
        ...scopeWhere(scope),
        policy_id: row.id,
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gt: now } }],
      },
    });
    if (effective)
      pins.push({ family, policyId: row.id, version: row.version_no });
  }
  const unit = pins.find((pin) => pin.family === 'attendance_unit');
  if (!unit)
    policyUnavailable('Publish the attendance policy before publishing', {
      action: 'publish_attendance_policy',
      family: 'attendance_unit',
      organizationId: scope.organizationId,
    });
  return { pins, unit };
}

async function pinPolicies(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  sessionIds: readonly string[],
  { pins, unit }: { pins: readonly PolicyPin[]; unit: PolicyPin },
) {
  for (const sessionId of sessionIds) {
    for (const pin of pins) {
      await tx.course_session_policy_pins.create({
        data: {
          ...scopeWhere(scope),
          session_id: sessionId,
          family: pin.family,
          policy_id: pin.policyId,
          policy_version: pin.version,
        },
      });
    }
    await tx.course_sessions.updateMany({
      where: { ...scopeWhere(scope), id: sessionId },
      data: { policy_version: unit.version },
    });
  }
}

/** FR-004/FR-008: publication, lifecycle history, policy pins, receipt and audit. */
export class PrismaTertiaryAttendancePublication implements Pick<
  TertiaryAttendanceStore,
  'commitPublication' | 'listPublishedSessions'
> {
  constructor(private readonly db: PrismaClient) {}

  async commitPublication(
    scope: TertiaryAttendanceScope,
    batchId: string,
    commit: TertiaryAttendancePublicationCommit,
  ): Promise<PublicationVersion> {
    return attendanceTransaction(this.db, async (tx) => {
      // Lock the offering first: two batches of one offering publish in turn.
      const roots = await tx.$queryRaw<{ offering_id: string }[]>(Prisma.sql`
        SELECT b.offering_id FROM public.course_session_batches b
        JOIN public.course_offerings o ON o.tenant_id = ${scope.tenantId}::uuid
          AND o.organization_id = ${scope.organizationId}::uuid AND o.id = b.offering_id
        WHERE b.tenant_id = ${scope.tenantId}::uuid
          AND b.organization_id = ${scope.organizationId}::uuid
          AND b.id = ${batchId}::uuid
        FOR UPDATE`);
      if (roots.length !== 1) notFound();
      const batch = await tx.course_session_batches.findFirst({
        where: { ...scopeWhere(scope), id: batchId },
      });
      if (!batch) notFound();
      // Rechecked here, before a write or a replayed result.
      await assertPublisherHoldsBatch(tx, scope, batch, commit.publisherId);
      const op = {
        operation: 'batch.publish',
        resourceId: batchId,
        actorId: commit.publisherId,
        intentId: commit.intentId,
        idempotencyKey: commit.idempotencyKey,
        content: commit.payloadDigest,
      };
      const prior = await tx.course_attendance_receipts.findFirst({
        where: {
          ...scopeWhere(scope),
          operation: op.operation,
          OR: [
            { intent_id: op.intentId },
            { idempotency_key: op.idempotencyKey },
          ],
        },
      });
      if (prior) {
        // The receipt keeps the request digest itself: findPublicationByKey reads it.
        if (
          prior.resource_id !== batchId ||
          prior.actor_id !== op.actorId ||
          prior.intent_id !== op.intentId ||
          prior.idempotency_key !== op.idempotencyKey ||
          prior.payload_digest !== commit.payloadDigest
        )
          conflict();
        if (prior.result_version === null) conflict();
        return {
          batchId,
          version: prior.result_version,
          status: 'published',
          deliveryByRecipient: {},
        };
      }
      const latest = await tx.course_session_batches.findFirst({
        where: {
          ...scopeWhere(scope),
          offering_id: batch.offering_id,
          period_id: batch.period_id,
          publication_version: { not: null },
        },
        orderBy: { publication_version: 'desc' },
      });
      const versions = await publicationLineage(
        tx,
        scope,
        batch.offering_id,
        batch.period_id,
      );
      const live = visiblePublication(versions);
      if (
        batch.publication_version !== null ||
        (live?.version ?? null) !== commit.expectedLiveVersion
      )
        conflict();
      // Every refusal comes before the first write.
      if (latest)
        await assertSupersedesOnlyOwn(tx, scope, latest, commit.publisherId);
      await assertPublicationSources(tx, scope, batch);
      const policies = await inForcePolicies(tx, scope);
      const next: PublicationVersion = {
        batchId,
        version: versions.reduce((max, v) => Math.max(max, v.version), 0) + 1,
        status: 'published',
        deliveryByRecipient: {},
      };
      const lineage = supersedePublication(versions, next, true);
      if (!same(lineage, commit.versions)) conflict();
      const changed = await tx.course_session_batches.updateMany({
        where: {
          ...scopeWhere(scope),
          id: batchId,
          publication_version: null,
        },
        data: { publication_version: next.version },
      });
      if (changed.count !== 1) conflict();
      const sessions = await tx.course_sessions.findMany({
        where: { ...scopeWhere(scope), batch_id: batchId },
        select: { id: true },
        take: TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS + 1,
      });
      for (const session of wholeOrRefuse(
        sessions,
        TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS,
      )) {
        const moved = await tx.course_sessions.updateMany({
          where: {
            ...scopeWhere(scope),
            id: session.id,
            lifecycle_version: 1,
          },
          data: { lifecycle_version: 2 },
        });
        if (moved.count !== 1) conflict();
        await tx.course_session_versions.create({
          data: {
            ...scopeWhere(scope),
            session_id: session.id,
            version: 2,
            state: 'published',
            supersedes_version: 1,
            changed_by: commit.publisherId,
            reason: `Published in publication version ${next.version}`,
          },
        });
      }
      await pinPolicies(
        tx,
        scope,
        sessions.map((s) => s.id),
        policies,
      );
      await writeReceipt(
        tx,
        scope,
        op,
        { resultVersion: next.version },
        commit.payloadDigest,
      );
      await auditTertiary(
        tx,
        { ...scope, userId: commit.publisherId },
        'tertiary_attendance.batch.published',
        'course_session_batches',
        batchId,
        { batch_id: batchId, publication_version: next.version },
      );
      return next;
    });
  }

  /**
   * Current publication only, and only sessions the actor teaches or is rostered
   * on. No role grants visibility here: the port carries no capability fact.
   */
  async listPublishedSessions(
    scope: TertiaryAttendanceScope,
    actorId: string,
    query: TertiaryAttendanceSessionListQuery,
  ): Promise<
    TertiaryAttendanceKeysetPage<TertiaryAttendancePublishedSessionRow>
  > {
    const limit = Math.min(Math.max(1, Math.trunc(query.limit)), 100);
    const offering = query.offeringId
      ? Prisma.sql`AND s.offering_id = ${query.offeringId}::uuid`
      : Prisma.empty;
    const after = query.after
      ? Prisma.sql`AND s.id > ${query.after}::uuid`
      : Prisma.empty;
    const rows = await this.db.$queryRaw<PublishedRow[]>(Prisma.sql`
      SELECT s.id AS session_id, s.batch_id, b.publication_version, v.state,
        s.offering_id, s.period_id, s.starts_at, s.ends_at, s.timezone,
        s.calendar_version, s.room_id, s.staff_id, s.timetable_version
      FROM public.course_sessions s
      JOIN public.course_session_batches b ON b.tenant_id = ${scope.tenantId}::uuid
        AND b.organization_id = ${scope.organizationId}::uuid AND b.id = s.batch_id
        AND b.publication_version IS NOT NULL
      JOIN public.course_session_versions v ON v.tenant_id = ${scope.tenantId}::uuid
        AND v.organization_id = ${scope.organizationId}::uuid AND v.session_id = s.id
        AND v.version = s.lifecycle_version
      WHERE s.tenant_id = ${scope.tenantId}::uuid
        AND s.organization_id = ${scope.organizationId}::uuid ${offering} ${after}
        AND NOT EXISTS (SELECT 1 FROM public.course_session_batches n
          WHERE n.tenant_id = ${scope.tenantId}::uuid
            AND n.organization_id = ${scope.organizationId}::uuid
            AND n.offering_id = b.offering_id AND n.period_id = b.period_id
            AND n.publication_version > b.publication_version)
        AND (EXISTS (SELECT 1 FROM public.tertiary_lecturer_assignments a
            JOIN public.staff st ON st.tenant_id = ${scope.tenantId}::uuid
              AND st.organization_id = ${scope.organizationId}::uuid
              AND st.id = a.staff_id AND st.deleted_at IS NULL
            WHERE a.tenant_id = ${scope.tenantId}::uuid
              AND a.organization_id = ${scope.organizationId}::uuid
              AND a.id = s.staff_assignment_id AND a.ended_at IS NULL
              AND st.user_id = ${actorId}::uuid)
          OR EXISTS (SELECT 1 FROM public.course_session_roster_entries e
            JOIN public.students l ON l.tenant_id = ${scope.tenantId}::uuid
              AND l.organization_id = ${scope.organizationId}::uuid
              AND l.id = e.learner_id AND l.deleted_at IS NULL
              AND l.profile_id = ${actorId}::uuid
            JOIN public.tertiary_course_reservations r
              ON r.tenant_id = ${scope.tenantId}::uuid
              AND r.organization_id = ${scope.organizationId}::uuid
              AND r.offering_id = s.offering_id AND r.student_id = l.id
              AND r.outcome = 'reserved'
            WHERE e.tenant_id = ${scope.tenantId}::uuid
              AND e.organization_id = ${scope.organizationId}::uuid
              AND e.session_id = s.id AND e.roster_version = s.roster_version
              AND s.session_kind = ANY(e.registered_kinds)))
      ORDER BY s.id
      LIMIT ${limit + 1}`);
    const page = rows.slice(0, limit);
    return {
      items: page.map((row) => ({
        sessionId: row.session_id,
        batchId: row.batch_id,
        publicationVersion: row.publication_version,
        state: row.state,
        version: sessionVersion(row),
        // The query keeps only the live batch, so its lineage head is the row's.
        publications: [
          {
            batchId: row.batch_id,
            version: row.publication_version,
            status: 'published' as const,
            deliveryByRecipient: {},
          },
        ],
      })),
      nextCursor: rows.length > limit ? page[page.length - 1].session_id : null,
    };
  }
}
