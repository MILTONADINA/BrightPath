/**
 * Feature 77 FR-035 to FR-037: the shared reads of the ethics approval and data
 * grant screens. Every query carries the tenant and the acting school.
 */
import type { PrismaService } from '../prisma/prisma.service';
import {
  SCREEN_PAGE_DEFAULT,
  SCREEN_PAGE_MAX,
  type ResearchProjectRowView,
} from './dto/university-research-screen-reads.dto';

export interface ScreenScope {
  readonly tenantId: string;
  readonly userId: string;
  readonly organizationId: string;
}

export const pageLimit = (limit?: number) =>
  Math.min(limit ?? SCREEN_PAGE_DEFAULT, SCREEN_PAGE_MAX);

/** One keyset page from `limit + 1` rows; the cursor is the last row's key. */
export function keysetPage<T, V>(
  rows: readonly T[],
  limit: number,
  key: (row: T) => string,
  items: V[],
) {
  return {
    items,
    limit,
    next_cursor: rows.length > limit ? key(rows[limit - 1]) : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

/** One page of the projects holding a proposal transition, by project id. */
export function projectsInTransition(
  prisma: PrismaService,
  scope: ScreenScope,
  transition: string,
  limit: number,
  cursor?: string,
) {
  return prisma.research_proposal_versions.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      transition,
      ...(cursor ? { project_id: { gt: cursor } } : {}),
    },
    distinct: ['project_id'],
    orderBy: { project_id: 'asc' },
    select: { project_id: true },
    take: limit + 1,
  });
}

/** Of these projects, those holding an active approval that has not ended. */
export async function activelyApproved(
  prisma: PrismaService,
  scope: ScreenScope,
  ids: string[],
): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await prisma.research_ethics_approvals.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      project_id: { in: ids },
      state: 'active',
      OR: [{ valid_to: null }, { valid_to: { gt: new Date() } }],
    },
    distinct: ['project_id'],
    select: { project_id: true },
    take: ids.length,
  });
  return new Set(rows.map((row) => row.project_id));
}

const projectWhere = (scope: ScreenScope, ids: string[]) => ({
  id: { in: ids },
  tenant_id: scope.tenantId,
  student_program_enrollments: {
    is: {
      tenant_id: scope.tenantId,
      programs: {
        is: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
      },
    },
  },
});

/**
 * The rows of these projects in id order, without any project the caller
 * researches or submitted (feature 30 FR-064): nobody decides their own case.
 */
export async function otherPeoplesProjects(
  prisma: PrismaService,
  scope: ScreenScope,
  ids: string[],
): Promise<ResearchProjectRowView[]> {
  if (!ids.length) return [];
  const { tenantId, userId } = scope;
  const projects = await prisma.research_projects.findMany({
    where: projectWhere(scope, ids),
    select: {
      id: true,
      title: true,
      status: true,
      supervisor_id: true,
      student_program_enrollments: { select: { student_id: true } },
    },
    orderBy: { id: 'asc' },
    take: ids.length,
  });
  const own = await prisma.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  const submitted = own
    ? await prisma.research_proposal_versions.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: scope.organizationId,
          project_id: { in: ids },
          transition: 'submitted',
          actor_id: own.id,
        },
        distinct: ['project_id'],
        select: { project_id: true },
        take: ids.length,
      })
    : [];
  const researched = await prisma.students.findMany({
    where: {
      tenant_id: tenantId,
      profile_id: userId,
      id: {
        in: projects.map((p) => p.student_program_enrollments.student_id),
      },
    },
    select: { id: true },
    take: ids.length,
  });
  const mineBySubmission = new Set(submitted.map((row) => row.project_id));
  const me = new Set(researched.map((row) => row.id));
  const others = projects.filter(
    (p) =>
      !mineBySubmission.has(p.id) &&
      !me.has(p.student_program_enrollments.student_id),
  );
  const names = await supervisorNames(
    prisma,
    scope,
    others.map((p) => p.supervisor_id),
  );
  return others.map((p) => ({
    id: p.id,
    title: p.title,
    stage: p.status,
    supervisor_name: names.get(p.supervisor_id) ?? null,
  }));
}

/** Full names by user id, inside the tenant. */
export async function namesOf(
  prisma: PrismaService,
  tenantId: string,
  userIds: string[],
): Promise<Map<string, string | null>> {
  if (!userIds.length) return new Map();
  const rows = await prisma.profiles.findMany({
    where: { tenant_id: tenantId, id: { in: userIds } },
    select: { id: true, full_name: true },
    take: userIds.length,
  });
  return new Map(rows.map((row) => [row.id, row.full_name]));
}

async function supervisorNames(
  prisma: PrismaService,
  scope: ScreenScope,
  staffIds: (string | null)[],
): Promise<Map<string | null, string | null>> {
  const ids = [...new Set(staffIds.filter((id): id is string => !!id))];
  if (!ids.length) return new Map();
  const staff = await prisma.staff.findMany({
    where: { tenant_id: scope.tenantId, id: { in: ids } },
    select: { id: true, user_id: true },
    take: ids.length,
  });
  const names = await namesOf(
    prisma,
    scope.tenantId,
    staff.map((row) => row.user_id),
  );
  return new Map(
    staff.map((row) => [row.id, names.get(row.user_id) ?? null] as const),
  );
}
