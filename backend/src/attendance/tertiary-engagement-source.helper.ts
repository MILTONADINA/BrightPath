import { Prisma } from '@prisma/client';
import type { TertiaryActor } from './tertiary-attendance-decisions.helper';

export interface RecordedAttendance {
  learners: number;
  sessions: number;
  missing: number;
  byState: Record<string, number>;
}

type SourceTx = Pick<Prisma.TransactionClient, '$queryRaw'>;

/**
 * SL-ENGAGE: the recorded course attendance of one offering of the actor's
 * school. Latest correction wins; `unmarked` is not a measurement; capture
 * signals are never read. Every table is filtered by tenant and school.
 */
export async function recordedAttendance(
  tx: SourceTx,
  actor: TertiaryActor,
  offeringId: string,
): Promise<RecordedAttendance> {
  const scoped = (alias: string) =>
    Prisma.sql`${Prisma.raw(alias)}.tenant_id = ${actor.tenantId}::uuid
      AND ${Prisma.raw(alias)}.organization_id = ${actor.organizationId}::uuid`;
  const source = Prisma.sql`
    WITH held AS (
      SELECT s.id, s.roster_version, s.session_kind
      FROM public.course_sessions s
      JOIN public.course_session_versions v ON ${scoped('v')}
        AND v.session_id = s.id AND v.version = s.lifecycle_version
      WHERE ${scoped('s')} AND s.offering_id = ${offeringId}::uuid
        AND v.state IN ('published','completed','corrected')
        AND s.ends_at <= clock_timestamp()
    ), marks AS (
      SELECT a.session_id, a.learner_id, COALESCE(c.state, a.state) AS state
      FROM public.course_attendance a
      JOIN held h ON h.id = a.session_id
      LEFT JOIN LATERAL (
        SELECT x.state FROM public.course_attendance_corrections x
        WHERE ${scoped('x')} AND x.record_id = a.id
        ORDER BY x.version DESC LIMIT 1
      ) c ON true
      WHERE ${scoped('a')} AND COALESCE(c.state, a.state) <> 'unmarked'
    )`;
  const states = await tx.$queryRaw<{ by_state: string; marks: number }[]>(
    Prisma.sql`${source}
      SELECT state AS by_state, COUNT(*)::int AS marks FROM marks
      GROUP BY state ORDER BY state`,
  );
  const summary = await tx.$queryRaw<
    { learners: number; sessions: number; missing: number }[]
  >(Prisma.sql`${source}
    SELECT
      (SELECT COUNT(DISTINCT learner_id)::int FROM marks) AS learners,
      (SELECT COUNT(*)::int FROM held) AS sessions,
      (SELECT COUNT(*)::int FROM held h
        JOIN public.course_session_roster_entries e ON ${scoped('e')}
          AND e.session_id = h.id AND e.roster_version = h.roster_version
          AND h.session_kind = ANY(e.registered_kinds)
        WHERE NOT EXISTS (SELECT 1 FROM marks m
          WHERE m.session_id = h.id AND m.learner_id = e.learner_id)) AS missing`);
  return {
    ...summary[0],
    byState: Object.fromEntries(states.map((r) => [r.by_state, r.marks])),
  };
}
