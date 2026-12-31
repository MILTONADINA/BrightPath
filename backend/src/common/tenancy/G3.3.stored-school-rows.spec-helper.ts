/** INV-TENANCY-099: a route only a stored named school grant admits. */
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  same,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const ADMITTED = `ADMIT:${SCHOOL}`;

/**
 * The real guard over the stored grants. The request's school scope is the
 * grant's school whatever school the caller names; the service narrows by it.
 */
export const proveStoredSchoolGrant: Prover = async (route) => {
  requireGuard(route, StoredSchoolCapabilityGuard);
  const capability = reflector.get<string[]>(
    'storedSchoolCapability',
    route.handler,
  )[0];
  const decide = async (
    world: GrantWorld,
    extra: Extra = {},
    sessionProven = true,
  ) => {
    const guard = await fromModule(StoredSchoolCapabilityGuard, world.db);
    const req: Record<string, unknown> & {
      organizationScope?: { organizationIds: string[] };
    } = {
      method: route.binding.split(' ')[0],
      user: { sub: PERSON, tenant_id: TENANT },
      headers: {},
      params: {},
      query: {},
      body: {},
      ...extra,
    };
    attachSnapshot(req, {
      kind: 'request',
      subjectId: PERSON,
      mfa: { sessionProven },
    } as never);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const granted = (overrides: Record<string, unknown> = {}) => {
    const world = grantWorld();
    return { world, row: world.named(capability, overrides) };
  };
  const { world, row } = granted();
  const actual: Record<string, string> = { positive: await decide(world) };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(world, extra);
  actual.noGrant = await decide(grantWorld());
  actual.siblingGrant = await decide(
    granted({ organization_id: SIBLING }).world,
  );
  actual.foreignTenant = await decide(
    granted({ tenant_id: OTHER_TENANT }).world,
  );
  actual.impersonated = await decide(world, {
    user: { sub: PERSON, tenant_id: TENANT, impersonationSessionId: 'imp-1' },
  });
  actual.withoutSecondFactor = await decide(world, {}, false);
  actual.beforeRevocation = await decide(world);
  world.revoke(row);
  actual.afterRevocation = await decide(world);
  const readOnly = capability.endsWith('.read');
  return {
    actual,
    expected: {
      positive: ADMITTED,
      ...same(Object.keys(NAMES_SIBLING), ADMITTED),
      noGrant: '403',
      siblingGrant: '403',
      foreignTenant: '403',
      impersonated: '403',
      withoutSecondFactor: readOnly
        ? ADMITTED
        : '403 SECURITY.STEP_UP.REQUIRED',
      beforeRevocation: ADMITTED,
      afterRevocation: '403',
    },
  };
};
