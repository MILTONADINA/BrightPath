/**
 * INV-TENANCY-099: routes decided by StoredSchoolCapabilityGuard (institution
 * set-up and the school's country profile, P5-44). The real guard reads the
 * route's own declared capability from stored grant rows.
 */
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SCHOOL_CAPABILITIES } from '../../auth/role-grants/school-capability.catalogue';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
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

interface Attempt {
  extra?: Extra;
  user?: object;
  proven?: boolean;
}

export const proveStoredSchoolCapability: Prover = async (route) => {
  requireGuard(route, StoredSchoolCapabilityGuard);
  const [capability] =
    reflector.get<string[] | undefined>(
      'storedSchoolCapability',
      route.handler,
    ) ?? [];
  if (!capability) throw new Error(`${route.binding}: no declared capability`);
  const needsFactor =
    SCHOOL_CAPABILITIES[capability as keyof typeof SCHOOL_CAPABILITIES].mfa ===
    'REQUIRED';
  const world = (tenant_id: string = TENANT) => {
    const w = grantWorld();
    const held = w.named(capability, { tenant_id });
    return { w, held };
  };
  const decide = (
    { w }: ReturnType<typeof world>,
    { extra = {}, user = {}, proven = true }: Attempt = {},
  ) => {
    const req = {
      method: 'GET',
      user: { sub: PERSON, tenant_id: TENANT, sessionId: SESSION_ID, ...user },
      headers: {},
      params: {},
      query: {},
      body: {},
      ...extra,
    } as { organizationScope?: { organizationIds: string[] } };
    attachSnapshot(req, {
      kind: 'request',
      subjectId: PERSON,
      mfa: { sessionProven: proven },
    } as unknown as Parameters<typeof attachSnapshot>[1]);
    const guard = new StoredSchoolCapabilityGuard(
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
    siblingHeader: { headers: { 'x-school-id': SIBLING } },
  };
  const held = world();
  const actual: Record<string, string> = { positive: await decide(held) };
  for (const [name, extra] of Object.entries(sibling))
    actual[name] = await decide(held, { extra });
  actual.foreignTenant = await decide(world(OTHER_TENANT));
  actual.impersonated = await decide(held, {
    user: { actorSub: 'support-1', impersonationSessionId: 'imp-1' },
  });
  if (needsFactor)
    actual.noSecondFactor = await decide(held, { proven: false });
  held.w.revoke(held.held);
  actual.afterRevocation = await decide(held);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      ...same(Object.keys(sibling), `ADMIT:${SCHOOL}`),
      foreignTenant: '403',
      impersonated: '403',
      ...(needsFactor
        ? { noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED' }
        : {}),
      afterRevocation: '403',
    },
  };
};
