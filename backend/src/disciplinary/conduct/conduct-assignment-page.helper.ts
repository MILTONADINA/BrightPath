import type { PrismaService } from '../../prisma/prisma.service';
import {
  conductPersonNames,
  type ConductReader,
} from './conduct-authority-mandate.helper';
import type { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

interface Row {
  id: string;
  version: number;
  organization_id: string;
  subject_user_id: string;
  partition: string | null;
  measure_id: string | null;
  behavior_incident_id: string | null;
  expires_at: Date | null;
  drafted_by: string;
}

const SELECT = {
  id: true,
  version: true,
  organization_id: true,
  subject_user_id: true,
  partition: true,
  measure_id: true,
  behavior_incident_id: true,
  expires_at: true,
  drafted_by: true,
} as const;

export async function assignmentPage(
  prisma: PrismaService,
  reader: ConductReader,
  where: Record<string, unknown>,
  query: ConductSafetyAssignmentListQueryDto,
) {
  const limit = query.limit ?? 20;
  const found: Row[] = await prisma.conduct_assignment_proposals.findMany({
    where: {
      ...where,
      tenant_id: reader.tenantId,
      // AND keeps a caller's own id filter beside the cursor.
      ...(query.after ? { AND: [{ id: { gt: query.after } }] } : {}),
    },
    select: SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const scanned = found.slice(0, limit);
  const rows = scanned;
  const measureIds = rows.flatMap((r) => (r.measure_id ? [r.measure_id] : []));
  const measures = measureIds.length
    ? await prisma.conduct_protective_measures.findMany({
        where: { tenant_id: reader.tenantId, id: { in: measureIds } },
        select: { id: true, student_id: true },
        take: measureIds.length,
      })
    : [];
  const learners = await conductLearnerNames(
    prisma,
    reader.tenantId,
    measures.map((m) => m.student_id),
  );
  const records = await conductRecordLabels(
    prisma,
    reader.tenantId,
    rows.flatMap((r) =>
      r.behavior_incident_id ? [r.behavior_incident_id] : [],
    ),
  );
  const people = await conductPersonNames(
    prisma,
    reader.tenantId,
    rows.map((r) => r.subject_user_id),
  );
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: rows.map((row) => {
      const measure = measures.find((m) => m.id === row.measure_id);
      return {
        id: row.id,
        version: row.version,
        person_name: people.get(row.subject_user_id) ?? null,
        partition: row.partition,
        learner_name: measure
          ? (learners.get(measure.student_id) ?? null)
          : null,
        record_label: row.behavior_incident_id
          ? (records.get(row.behavior_incident_id) ?? 'One record')
          : null,
        expires_at: row.expires_at,
        may_decide:
          row.drafted_by !== reader.userId &&
          row.subject_user_id !== reader.userId,
      };
    }),
    nextCursor: found.length > limit ? scanned[scanned.length - 1].id : null,
  };
}

export async function conductLearnerNames(
  prisma: PrismaService,
  tenantId: string,
  ids: readonly string[],
) {
  const wanted = [...new Set(ids)];
  if (!wanted.length) return new Map<string, string>();
  const students = await prisma.students.findMany({
    where: { id: { in: wanted }, tenant_id: tenantId, deleted_at: null },
    select: { id: true, first_name: true, last_name: true },
    take: wanted.length,
  });
  return new Map(
    students.map((s) => [s.id, `${s.first_name} ${s.last_name}`.trim()]),
  );
}

/** Learner and day only; nothing of what happened. */
export function conductRecordLabel(
  learner: string | undefined,
  day: Date,
): string {
  return `${learner ?? 'A learner'}, ${day.toISOString().slice(0, 10)}`;
}

export async function conductRecordLabels(
  prisma: PrismaService,
  tenantId: string,
  ids: readonly string[],
) {
  const wanted = [...new Set(ids)];
  if (!wanted.length) return new Map<string, string>();
  const incidents = await prisma.behavior_incidents.findMany({
    where: { id: { in: wanted }, tenant_id: tenantId },
    select: { id: true, student_id: true, incident_date: true },
    take: wanted.length,
  });
  const learners = await conductLearnerNames(
    prisma,
    tenantId,
    incidents.map((i) => i.student_id),
  );
  return new Map(
    incidents.map((i) => [
      i.id,
      conductRecordLabel(learners.get(i.student_id), i.incident_date),
    ]),
  );
}
