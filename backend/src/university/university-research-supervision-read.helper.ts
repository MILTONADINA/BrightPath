import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { universityOrganizationWhere } from './university-authorization-context.helper';
import type {
  SupervisionCapacityState,
  UniversityResearchAssignedProjectPageDto,
  UniversityResearchSupervisionRuleViewDto,
} from './dto/university-research-supervision-read.dto';

/**
 * BPB-RESEARCH-SUPERVISION FR-018 / FR-022 / US-77.2 - pure pieces and the
 * bounded assigned-projects query behind UniversityResearchSupervisionReadService.
 */

/** Effective-dated window predicate at one instant (valid_from <= now < valid_to). */
export function effectiveAt(now: Date) {
  return [
    { valid_from: { lte: now } },
    { OR: [{ valid_to: null }, { valid_to: { gt: now } }] },
  ];
}

/**
 * The gauge state. A missing rule and an undecided capacity are explicit
 * states; no default capacity is ever substituted (FR-018, no five-to-ten).
 */
export function capacityState(
  rule: Pick<UniversityResearchSupervisionRuleViewDto, 'capacity'> | null,
  activeCount: number,
): { state: SupervisionCapacityState; remaining: number | null } {
  if (rule === null) return { state: 'RULE_MISSING', remaining: null };
  if (rule.capacity === null)
    return { state: 'CAPACITY_UNDECIDED', remaining: null };
  const remaining = Math.max(0, rule.capacity - activeCount);
  return {
    state: activeCount >= rule.capacity ? 'AT_CAPACITY' : 'WITHIN_CAPACITY',
    remaining,
  };
}

export function clampAssignedLimit(
  limit: number | undefined,
  fallback: number,
  max: number,
): number {
  if (limit === undefined || !Number.isFinite(limit)) return fallback;
  return Math.min(Math.max(1, Math.trunc(limit)), max);
}

/**
 * FR-022 - the caller's assigned projects, keyset-paged by project id. The only
 * relationship admitted is an effective supervisor_assignments row whose
 * supervisor is one of the caller's own staff rows. Every query predicates the
 * tenant and the caller's schools; the project is re-read through its programme
 * enrolment inside the same school predicate, so a stale assignment row cannot
 * reach another school's project. Role rank is never an input.
 */
export async function loadAssignedProjectPage(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  limit: number,
  cursor: string | undefined,
  now: Date,
): Promise<UniversityResearchAssignedProjectPageDto> {
  const { tenantId, userId } = context;
  const staffRows = await prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      user_id: userId,
      deleted_at: null,
      ...universityOrganizationWhere(context),
    },
    select: { id: true, organization_id: true },
    take: 100,
  });
  const staffIds = staffRows.map((row) => row.id);
  const schools = [
    ...new Set(
      staffRows
        .map((row) => row.organization_id)
        .filter((id): id is string => typeof id === 'string'),
    ),
  ];
  if (staffIds.length === 0 || schools.length === 0)
    return { items: [], limit, next_cursor: null };

  const assignments = await prisma.supervisor_assignments.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: schools },
      supervisor_id: { in: staffIds },
      ...(cursor ? { project_id: { gt: cursor } } : {}),
      AND: effectiveAt(now),
    },
    distinct: ['project_id'],
    orderBy: { project_id: 'asc' },
    select: { project_id: true, role: true },
    take: limit + 1,
  });
  const page = assignments.slice(0, limit);
  const hasMore = assignments.length > limit;
  if (page.length === 0) return { items: [], limit, next_cursor: null };

  const projects = await prisma.research_projects.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: page.map((row) => row.project_id) },
      academic_programs: {
        is: {
          tenant_id: tenantId,
          academic_departments: {
            is: {
              tenant_id: tenantId,
              faculties: {
                is: { tenant_id: tenantId, organization_id: { in: schools } },
              },
            },
          },
        },
      },
      student_program_enrollments: {
        is: {
          tenant_id: tenantId,
          programs: {
            is: { tenant_id: tenantId, organization_id: { in: schools } },
          },
        },
      },
    },
    select: {
      id: true,
      title: true,
      status: true,
      proposal_version: true,
      proposal_date: true,
      submission_date: true,
      academic_program_id: true,
    },
    take: limit,
  });
  const byId = new Map(projects.map((row) => [row.id, row]));
  const items = page.flatMap((assignment) => {
    const project = byId.get(assignment.project_id);
    if (!project?.academic_program_id) return [];
    return [
      {
        id: project.id,
        title: project.title,
        status: project.status,
        proposal_version: project.proposal_version,
        programme_id: project.academic_program_id,
        relationship_role: assignment.role,
        proposal_date: project.proposal_date,
        submission_date: project.submission_date,
      },
    ];
  });
  return {
    items,
    limit,
    next_cursor: hasMore ? page[page.length - 1].project_id : null,
  };
}
