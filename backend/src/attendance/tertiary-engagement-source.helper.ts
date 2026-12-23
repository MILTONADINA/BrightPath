import { Prisma } from '@prisma/client';
import type { TertiaryActor } from './tertiary-attendance-decisions.helper';
import type { StateCell } from './tertiary-engagement-suppression.helper';

export interface RecordedAttendance {
  /** Distinct learners and sessions of the qualifying sessions only. */
  learners: number;
  sessions: number;
  /** Rostered learners without a mark, over every held session. */
  missing: number;
  /** Marks of any held session, whether or not the session qualifies. */
  recorded: number;
  cells: StateCell[];
}

type SourceTx = Pick<Prisma.TransactionClient, '$queryRaw'>;

/**
 * SL-ENGAGE: the recorded course attendance of one offering of the actor's
 * school. Latest correction wins; `unmarked` is not a measurement; capture
 * signals are never read. Every table is filtered by tenant and school. A
 * session recording fewer distinct learners than the floor is left out of every
 * published figure, so one small session cannot be read as a difference.
 *
 * Both statements spell the source chain out in full: the schema-dependency
 * gate reads one SQL template at a time, so a chain shared by interpolation
 * makes its CTE names look like tables no migration defines. Edit both copies
 * together; the J149 spec refuses any difference.
 */
export async function recordedAttendance(
  tx: SourceTx,
  actor: TertiaryActor,
  offeringId: string,
  floor: number,
): Promise<RecordedAttendance> {
  // Every table read carries both predicates; the aliases are written out.
  const tenant = Prisma.sql`${actor.tenantId}::uuid`;
  const school = Prisma.sql`${actor.organizationId}::uuid`;
  const states = await tx.$queryRaw<
    { by_state: string; marks: number; learners: number }[]
  >(Prisma.sql`
    WITH held AS (
      SELECT s.id, s.roster_version, s.session_kind
      FROM public.course_sessions s
      JOIN public.course_session_versions v ON v.tenant_id = ${tenant}
        AND v.organization_id = ${school}
        AND v.session_id = s.id AND v.version = s.lifecycle_version
      WHERE s.tenant_id = ${tenant} AND s.organization_id = ${school}
        AND s.offering_id = ${offeringId}::uuid
        AND v.state IN ('published','completed','corrected')
        AND s.ends_at <= clock_timestamp()
    ), marks AS (
      SELECT a.session_id, a.learner_id, COALESCE(c.state, a.state) AS state
      FROM public.course_attendance a
      JOIN held h ON h.id = a.session_id
      LEFT JOIN LATERAL (
        SELECT x.state FROM public.course_attendance_corrections x
        WHERE x.tenant_id = ${tenant} AND x.organization_id = ${school}
          AND x.record_id = a.id
        ORDER BY x.version DESC LIMIT 1
      ) c ON true
      WHERE a.tenant_id = ${tenant} AND a.organization_id = ${school}
        AND COALESCE(c.state, a.state) <> 'unmarked'
    ), qualifying AS (
      SELECT session_id FROM marks GROUP BY session_id
      HAVING COUNT(DISTINCT learner_id) >= ${floor}
    ), counted AS (
      SELECT m.* FROM marks m JOIN qualifying q ON q.session_id = m.session_id
    )
      SELECT state AS by_state, COUNT(*)::int AS marks,
        COUNT(DISTINCT learner_id)::int AS learners FROM counted
      GROUP BY state ORDER BY state`);
  const summary = await tx.$queryRaw<
    {
      learners: number;
      sessions: number;
      missing: number;
      recorded: number;
    }[]
  >(Prisma.sql`
    WITH held AS (
      SELECT s.id, s.roster_version, s.session_kind
      FROM public.course_sessions s
      JOIN public.course_session_versions v ON v.tenant_id = ${tenant}
        AND v.organization_id = ${school}
        AND v.session_id = s.id AND v.version = s.lifecycle_version
      WHERE s.tenant_id = ${tenant} AND s.organization_id = ${school}
        AND s.offering_id = ${offeringId}::uuid
        AND v.state IN ('published','completed','corrected')
        AND s.ends_at <= clock_timestamp()
    ), marks AS (
      SELECT a.session_id, a.learner_id, COALESCE(c.state, a.state) AS state
      FROM public.course_attendance a
      JOIN held h ON h.id = a.session_id
      LEFT JOIN LATERAL (
        SELECT x.state FROM public.course_attendance_corrections x
        WHERE x.tenant_id = ${tenant} AND x.organization_id = ${school}
          AND x.record_id = a.id
        ORDER BY x.version DESC LIMIT 1
      ) c ON true
      WHERE a.tenant_id = ${tenant} AND a.organization_id = ${school}
        AND COALESCE(c.state, a.state) <> 'unmarked'
    ), qualifying AS (
      SELECT session_id FROM marks GROUP BY session_id
      HAVING COUNT(DISTINCT learner_id) >= ${floor}
    ), counted AS (
      SELECT m.* FROM marks m JOIN qualifying q ON q.session_id = m.session_id
    )
    SELECT
      (SELECT COUNT(DISTINCT learner_id)::int FROM counted) AS learners,
      (SELECT COUNT(*)::int FROM qualifying) AS sessions,
      (SELECT COUNT(*)::int FROM marks) AS recorded,
      (SELECT COUNT(*)::int FROM held h
        JOIN public.course_session_roster_entries e ON e.tenant_id = ${tenant}
          AND e.organization_id = ${school}
          AND e.session_id = h.id AND e.roster_version = h.roster_version
          AND h.session_kind = ANY(e.registered_kinds)
        WHERE NOT EXISTS (SELECT 1 FROM marks m
          WHERE m.session_id = h.id AND m.learner_id = e.learner_id)) AS missing`);
  return {
    ...summary[0],
    cells: states.map((r) => ({
      state: r.by_state,
      marks: r.marks,
      learners: r.learners,
    })),
  };
}
