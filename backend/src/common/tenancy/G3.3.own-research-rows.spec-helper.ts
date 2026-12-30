/** INV-TENANCY-099: the student's own research projects (feature 77 FR-011). */
import { ResearchSchoolScopeGuard } from '../../university/research-school-scope.guard';
import { UniversityResearchMineController } from '../../university/university-research-mine.controller';
import { UniversityResearchMineService } from '../../university/university-research-mine.service';
import {
  LEAF_A1,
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

export const proveOwnResearch: Prover = async (route) => {
  requireGuard(route, ResearchSchoolScopeGuard);
  requireHandler(route, UniversityResearchMineController, 'list');
  const decide = (extra: Extra = {}) => {
    const asked: unknown[] = [];
    const prisma = {
      students: {
        findFirst: (args: unknown) => {
          asked.push(args);
          return Promise.resolve(null);
        },
      },
    };
    const controller = new UniversityResearchMineController(
      new UniversityResearchMineService(prisma as never),
    );
    const req = {
      ...sessionRequest(route, extra),
      authorizedRoleRows: [{ role: 'student', organization_id: LEAF_A1 }],
    };
    return outcome(
      () => controller.list(req as never, {}),
      () => `ADMIT:${JSON.stringify(asked)}`,
    );
  };
  const own = await decide();
  const actual: Record<string, string> = { positive: own };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(extra);
  actual.impersonated = (await decide(IMPERSONATED)).slice(0, 3);
  return {
    actual,
    expected: {
      positive: `ADMIT:[{"where":{"profile_id":"${String(sessionRequest(route).user.sub)}","tenant_id":"${TENANT_A}","deleted_at":null},"select":{"id":true}}]`,
      ...same(Object.keys(NAMES_SIBLING), own),
      impersonated: '403',
    },
  };
};
