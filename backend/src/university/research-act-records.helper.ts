/**
 * Feature 77 FR-040: one keyset page of the appointments, defence times,
 * defences or result sources of a project, under tenant and school.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type {
  ResearchActPeopleQueryDto,
  ResearchActRecordQueryDto,
} from './dto/university-research-act-reads.dto';
import { lower, type ProjectParties } from './research-own-project.helper';
import {
  namesOf,
  pageLimit,
  type ScreenScope,
} from './university-research-screen-reads.helper';

type Choice = { id: string; label: string };

const day = (value: Date) => value.toISOString().slice(0, 16).replace('T', ' ');

export async function recordChoices(
  prisma: PrismaService,
  scope: ScreenScope,
  projectId: string,
  query: ResearchActRecordQueryDto,
): Promise<Choice[]> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    project_id: projectId,
    ...(query.cursor ? { id: { gt: query.cursor } } : {}),
  };
  const page = {
    orderBy: { id: 'asc' as const },
    take: pageLimit(query.limit) + 1,
  };
  if (query.kind === 'appointment') {
    const rows = await prisma.examiner_appointments.findMany({
      where,
      select: { id: true, examiner_id: true, external: true },
      ...page,
    });
    const names = await staffNames(
      prisma,
      scope.tenantId,
      rows.map((row) => row.examiner_id),
    );
    return rows.map((row) => ({
      id: row.id,
      label: `${names.get(row.examiner_id) ?? 'External examiner'} (${
        row.external ? 'external' : 'internal'
      })`,
    }));
  }
  if (query.kind === 'interval') {
    const rows = await prisma.research_calendar_intervals.findMany({
      where: { ...where, kind: 'defence' },
      select: { id: true, starts_at: true },
      ...page,
    });
    return rows.map((row) => ({
      id: row.id,
      label: `Defence time ${day(row.starts_at)} UTC`,
    }));
  }
  if (query.kind === 'defence') {
    const rows = await prisma.research_defence_records.findMany({
      where,
      select: { id: true, attendance: true, created_at: true },
      ...page,
    });
    return rows.map((row) => ({
      id: row.id,
      label: `Defence recorded ${day(row.created_at)} UTC (${row.attendance})`,
    }));
  }
  const rows = await prisma.research_examination_decisions.findMany({
    where,
    select: { id: true, label: true, created_at: true },
    ...page,
  });
  return rows.map((row) => ({
    id: row.id,
    label: `Examination decision ${row.label}, ${day(row.created_at)} UTC`,
  }));
}

/**
 * The school's staff who may take the role: never the caller or the learner,
 * never an examiner as supervisor nor a supervisor as examiner.
 */
export function candidateStaff(
  prisma: PrismaService,
  scope: ScreenScope,
  parties: ProjectParties,
  query: ResearchActPeopleQueryDto,
): Promise<{ id: string }[]> {
  const excluded =
    query.act === 'supervisor'
      ? parties.examinerStaff
      : parties.supervisorStaff;
  const barred = [
    lower(scope.userId),
    ...(parties.learner ? [parties.learner] : []),
  ];
  return prisma.staff.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      deleted_at: null,
      id: {
        notIn: [...excluded],
        ...(query.cursor ? { gt: query.cursor } : {}),
      },
      user_id: { notIn: barred },
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: pageLimit(query.limit) + 1,
  });
}

export async function staffNames(
  prisma: PrismaService,
  tenantId: string,
  staffIds: string[],
): Promise<Map<string, string | null>> {
  if (!staffIds.length) return new Map();
  const staff = await prisma.staff.findMany({
    where: { tenant_id: tenantId, id: { in: staffIds } },
    select: { id: true, user_id: true },
    take: staffIds.length,
  });
  const names = await namesOf(
    prisma,
    tenantId,
    staff.map((row) => row.user_id),
  );
  return new Map(staff.map((row) => [row.id, names.get(row.user_id) ?? null]));
}
