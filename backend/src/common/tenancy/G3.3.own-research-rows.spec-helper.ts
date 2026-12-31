/** INV-TENANCY-099: the student's own thesis routes (feature 77 FR-032). */
import { ResearchSchoolScopeGuard } from '../../university/research-school-scope.guard';
import { UniversityResearchOwnProjectsController } from '../../university/university-research-own-projects.controller';
import { UniversityResearchOwnProjectsService } from '../../university/university-research-own-projects.service';
import { UniversityResearchSubmissionController } from '../../university/university-research-submission.controller';
import { UniversityResearchSubmissionService } from '../../university/university-research-submission.service';
import {
  LEAF_A1,
  LEAF_A2,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  IMPERSONATED,
  NAMES_SIBLING,
  outcome,
  requireGuard,
  requireHandler,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** Each read is recorded and answers nothing. */
function recorder(rows: Record<string, unknown> = {}) {
  const asked: unknown[] = [];
  const model = (name: string) => ({
    findFirst: (args: unknown) => {
      asked.push(args);
      return Promise.resolve(rows[name] ?? null);
    },
    findMany: (args: unknown) => {
      asked.push(args);
      return Promise.resolve([]);
    },
  });
  return {
    asked,
    prisma: {
      students: model('students'),
      research_projects: model('research_projects'),
    },
  };
}

export const proveOwnResearch: Prover = async (route) => {
  requireGuard(route, ResearchSchoolScopeGuard);
  const submits = route.binding.startsWith('POST ');
  if (submits)
    requireHandler(route, UniversityResearchSubmissionController, 'submit');
  else requireHandler(route, UniversityResearchOwnProjectsController, 'list');

  const decide = async (extra: Extra = {}) => {
    const { asked, prisma } = recorder({ students: { id: 'student-1' } });
    const req = {
      ...sessionRequest(route, extra),
      authorizedRoleRows: [{ role: 'student', organization_id: LEAF_A1 }],
      organizationScope: { tenantWide: false, organizationIds: [LEAF_A1] },
    } as never;
    const run = () =>
      submits
        ? new UniversityResearchSubmissionController(
            new UniversityResearchSubmissionService(prisma as never),
          ).submit('project-1', {} as never, req)
        : new UniversityResearchOwnProjectsController(
            new UniversityResearchOwnProjectsService(prisma as never),
          ).list({}, req);
    const answer = await outcome(run);
    const sent = JSON.stringify(asked);
    const bound =
      sent.includes(TENANT_A) &&
      sent.includes(LEAF_A1) &&
      !sent.includes(LEAF_A2);
    return `${answer} ${bound ? 'BOUND' : 'UNREAD'}`;
  };

  const own = await decide();
  const actual: Record<string, string> = { positive: own };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(extra);
  actual.impersonated = await decide(IMPERSONATED);
  return {
    actual,
    expected: {
      positive: submits ? '404 BOUND' : 'ADMIT BOUND',
      ...same(Object.keys(NAMES_SIBLING), own),
      impersonated: '403 AUTH.IMPERSONATION.DENIED UNREAD',
    },
  };
};
