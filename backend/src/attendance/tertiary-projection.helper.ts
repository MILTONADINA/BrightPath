import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryAttendanceProjection } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';

/**
 * FR-001: the versioned attendance projection, computed from COMMITTED
 * attendance only (feature 85 commits with their latest correction applied).
 * It carries counts, a denominator and completeness; never a percentage and
 * never a stored verdict. The deprecated course_enrollments.attendance_percentage
 * is not read. The projection version changes whenever a commit or a
 * correction in scope changes, so a decision made on an older version is stale.
 */

interface StatusCountRow {
  status: string;
  n: number;
  commits: number;
  last_commit: Date | null;
  corrections: number;
  last_correction: Date | null;
}

type ProjectionReader = Pick<
  PrismaService,
  '$queryRaw' | 'students' | 'attendance_sessions'
>;

/** Throw 404 unless the learner is a live student of the actor's leaf. */
export async function assertLearnerInLeaf(
  prisma: Pick<PrismaService, 'students'>,
  actor: TertiaryActor,
  learnerId: string,
): Promise<void> {
  const learner = await prisma.students.findFirst({
    where: {
      id: learnerId,
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) throw tertiaryNotFound();
}

export async function computeTertiaryProjection(
  prisma: ProjectionReader,
  actor: TertiaryActor,
  learnerId: string,
  cohortId: string,
): Promise<TertiaryAttendanceProjection> {
  await assertLearnerInLeaf(prisma, actor, learnerId);
  const rows = await prisma.$queryRaw<StatusCountRow[]>(Prisma.sql`
    SELECT COALESCE(c.status, m.status) AS status,
           COUNT(*)::int AS n,
           COUNT(DISTINCT m.commit_id)::int AS commits,
           MAX(cm.committed_at) AS last_commit,
           COUNT(c.status)::int AS corrections,
           MAX(c.corrected_at) AS last_correction
      FROM attendance_commit_marks m
      JOIN attendance_commits cm
        ON cm.id = m.commit_id
       AND cm.tenant_id = m.tenant_id
       AND cm.organization_id = m.organization_id
      JOIN attendance_sessions s
        ON s.id = m.session_id
       AND s.tenant_id = m.tenant_id
       AND s.organization_id = m.organization_id
      LEFT JOIN LATERAL (
        SELECT ac.status, ac.corrected_at
          FROM attendance_corrections ac
         WHERE ac.commit_id = m.commit_id
           AND ac.learner_id = m.learner_id
           AND ac.tenant_id = m.tenant_id
           AND ac.organization_id = m.organization_id
         ORDER BY ac.version_no DESC
         LIMIT 1
      ) c ON true
     WHERE m.tenant_id = ${actor.tenantId}::uuid
       AND m.organization_id = ${actor.organizationId}::uuid
       AND m.learner_id = ${learnerId}::uuid
       AND s.cohort_id = ${cohortId}::uuid
     GROUP BY 1
  `);
  const openSessions = await prisma.attendance_sessions.count({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      cohort_id: cohortId,
      status: 'open',
    },
  });
  const statusCounts: Record<string, number> = {};
  let denominator = 0;
  for (const row of rows) {
    statusCounts[row.status] = row.n;
    denominator += row.n;
  }
  return {
    learnerId,
    statusCounts,
    denominator,
    isComplete: denominator > 0 && openSessions === 0,
    projectionVersion: projectionVersionOf(cohortId, rows, openSessions),
  };
}

function projectionVersionOf(
  cohortId: string,
  rows: StatusCountRow[],
  openSessions: number,
): string {
  const facts = [...rows]
    .sort((a, b) => a.status.localeCompare(b.status))
    .map((r) =>
      [
        r.status,
        r.n,
        r.commits,
        r.last_commit?.toISOString() ?? '',
        r.corrections,
        r.last_correction?.toISOString() ?? '',
      ].join('|'),
    );
  return createHash('sha256')
    .update([cohortId, openSessions, ...facts].join('\n'))
    .digest('hex');
}
