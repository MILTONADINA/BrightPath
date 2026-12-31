/** INV-TENANCY-099: routes only the stored school grant admits (FR-072c door). */
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SCHOOL_GRANT_DOOR_KEY } from '../../auth/role-grants/school-grant-door.helper';
import { SCHOOL_GRANT_ROUTE } from '../../auth/role-grants/school-grant-route';
import { RolesGuard } from '../../auth/roles.guard';
import type { PrismaService } from '../../prisma/prisma.service';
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

/**
 * The only doors here that ask for no second factor. Written out, so that a
 * capability losing its step-up in the catalogue fails its row.
 */
const NO_SECOND_FACTOR: ReadonlySet<string> = new Set([
  'university.research_policy.draft',
  'university.research_policy.read',
  'university.research_decision.read',
]);

export const proveSchoolGrantDoor: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const capability = Reflect.getMetadata(
    SCHOOL_GRANT_DOOR_KEY,
    route.handler,
  ) as string;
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
    const guard = new RolesGuard(reflector, w.db as unknown as PrismaService);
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
      ...same(Object.keys(sibling), '404'),
      foreignTenant: '403',
      suppliedTenant: '403',
      impersonated: '403',
      noSecondFactor: NO_SECOND_FACTOR.has(capability)
        ? `ADMIT:${SCHOOL}`
        : '403 SECURITY.STEP_UP.REQUIRED',
      afterRevocation: '403',
    },
  };
};

/** A label gate with a second door: the school the body names (FR-095). */
export const proveBodySchoolGrant: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const { capability } = Reflect.getMetadata(
    SCHOOL_GRANT_ROUTE,
    route.handler,
  ) as { capability: string };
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
    const named = w.grant({
      role: 'school_administrator',
      operations: [capability],
      tenant_id,
    });
    return { w, named };
  };
  const decide = (
    { w }: ReturnType<typeof world>,
    extra: Extra = { body: { organization_id: SCHOOL } },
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
    const guard = new RolesGuard(reflector, w.db as unknown as PrismaService);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const held = world();
  const actual: Record<string, string> = { positive: await decide(held) };
  actual.siblingSchool = await decide(held, {
    body: { organization_id: SIBLING },
  });
  actual.noSchool = await decide(held, {});
  actual.foreignTenant = await decide(world(OTHER_TENANT));
  actual.impersonated = await decide(held, undefined, {
    actorSub: 'support-1',
    impersonationSessionId: 'imp-1',
  });
  held.w.revoke(held.named);
  actual.afterRevocation = await decide(held);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      ...same(
        [
          'siblingSchool',
          'noSchool',
          'foreignTenant',
          'impersonated',
          'afterRevocation',
        ],
        '403',
      ),
    },
  };
};
