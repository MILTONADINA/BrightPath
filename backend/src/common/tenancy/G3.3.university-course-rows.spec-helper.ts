/** INV-TENANCY-099: the university course routes, decided by their own guard. */
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { UniversityCourseCatalogueGuard } from '../../university/university-course-catalogue.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  reflector,
  requireGuard,
  same,
  SESSION_ID,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveUniversityCourse: Prover = async (route) => {
  requireGuard(route, UniversityCourseCatalogueGuard);
  const [capability] = Reflect.getMetadata(
    'universityCourseDuties',
    route.handler,
  ) as string[];
  const world = (tenant_id: string = TENANT, factor = true) => {
    const w = grantWorld();
    w.db.$queryRaw = () =>
      Promise.resolve([
        {
          factor_id: factor ? 'f' : null,
          elevated_at: factor ? new Date() : null,
          principal_epoch: factor ? 0 : null,
          has_verified_factor: true,
        },
      ]);
    const named = w.named(capability, { tenant_id });
    return { w, named };
  };
  const decide = (
    { w }: ReturnType<typeof world>,
    extra: Extra = {},
    user: object = {},
  ) => {
    const req = {
      method: route.binding.split(' ')[0],
      user: {
        sub: PERSON,
        tenant_id: TENANT,
        sessionId: SESSION_ID,
        ...user,
      },
      headers: {},
      params: {},
      query: {},
      body: {},
      ...extra,
    } as { organizationScope?: { organizationIds: string[] } };
    const guard = new UniversityCourseCatalogueGuard(
      reflector,
      w.db as unknown as PrismaService,
    );
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const sibling: Record<string, Extra> = {
    siblingQuery: { query: { organization_id: SIBLING } },
    siblingBody: { body: { organization_id: SIBLING } },
    siblingHeader: { headers: { 'x-school-id': SIBLING } },
  };
  const held = world();
  const actual: Record<string, string> = { positive: await decide(held) };
  for (const [name, extra] of Object.entries(sibling))
    actual[name] = await decide(held, extra);
  actual.foreignTenant = await decide(world(OTHER_TENANT));
  actual.suppliedTenant = await decide(held, {
    headers: { 'x-tenant-id': OTHER_TENANT },
  });
  actual.impersonated = await decide(
    held,
    {},
    { actorSub: 'support-1', impersonationSessionId: 'imp-1' },
  );
  actual.noSecondFactor = await decide(world(TENANT, false));
  held.w.revoke(held.named);
  actual.afterRevocation = await decide(held);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      // The scope comes from the grants, so a named sibling never enters it.
      ...same(Object.keys(sibling), `ADMIT:${SCHOOL}`),
      foreignTenant: '403',
      // The tenant is the session's; a supplied header is not read.
      suppliedTenant: `ADMIT:${SCHOOL}`,
      impersonated: '403',
      noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED',
      afterRevocation: '403',
    },
  };
};
