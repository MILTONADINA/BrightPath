/** INV-TENANCY-099: the cohort-grant door of the academic screens' two reads. */
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { COHORT_HOLDER_DOOR } from '../school-holder-list-door';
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

export const proveCohortHolderRead: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  if (Reflect.getMetadata(COHORT_HOLDER_DOOR, route.handler) !== true)
    throw new Error('the route declares no cohort-holder door');
  const world = (tenant_id: string = TENANT) => {
    const w = grantWorld();
    w.db.$queryRaw = () =>
      Promise.resolve([
        {
          factor_id: 'f',
          elevated_at: new Date(),
          principal_epoch: 0,
          has_verified_factor: true,
        },
      ]);
    const held = w.grant({
      tenant_id,
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });
    return { w, held };
  };
  const decide = (
    { w }: ReturnType<typeof world>,
    extra: Extra = {},
    user: object = {},
  ) => {
    const req = {
      method: 'GET',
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
    const guard = new RolesGuard(reflector, w.db as unknown as PrismaService);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const sibling: Record<string, Extra> = {
    siblingQuery: { query: { organization_id: SIBLING } },
    siblingHeader: { headers: { 'x-school-id': SIBLING } },
  };
  const held = world();
  const actual: Record<string, string> = { positive: await decide(held) };
  for (const [name, extra] of Object.entries(sibling))
    actual[name] = await decide(held, extra);
  actual.foreignTenant = await decide(world(OTHER_TENANT));
  actual.impersonated = await decide(
    held,
    {},
    { actorSub: 'support-1', impersonationSessionId: 'imp-1' },
  );
  held.w.revoke(held.held);
  actual.afterRevocation = await decide(held);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      ...same(Object.keys(sibling), '404'),
      foreignTenant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
