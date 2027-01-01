import { schoolMember } from '../../approver-grants/approver-grants-read.helper';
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
  expires_at: true,
  drafted_by: true,
} as const;

export async function assignmentPage(
  prisma: PrismaService,
  reader: ConductReader,
  where: Record<string, unknown>,
  query: ConductSafetyAssignmentListQueryDto,
  own = false,
) {
  const limit = query.limit ?? 20;
  const found: Row[] = await prisma.conduct_assignment_proposals.findMany({
    where: {
      ...where,
      tenant_id: reader.tenantId,
      ...(query.after ? { id: { gt: query.after } } : {}),
    },
    select: SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const scanned = found.slice(0, limit);
  // A person who has left the school no longer sees its responsibilities.
  const rows = own ? await stillAt(prisma, reader, scanned) : scanned;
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
        expires_at: row.expires_at,
        may_decide:
          row.drafted_by !== reader.userId &&
          row.subject_user_id !== reader.userId,
      };
    }),
    nextCursor: found.length > limit ? scanned[scanned.length - 1].id : null,
  };
}

async function stillAt(
  prisma: PrismaService,
  reader: ConductReader,
  rows: Row[],
) {
  const member = new Map<string, boolean>();
  for (const school of new Set(rows.map((r) => r.organization_id)))
    member.set(
      school,
      await schoolMember(prisma, reader.tenantId, school, reader.userId),
    );
  return rows.filter((row) => member.get(row.organization_id));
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
