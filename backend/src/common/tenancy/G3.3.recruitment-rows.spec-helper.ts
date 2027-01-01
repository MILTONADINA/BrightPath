/**
 * INV-TENANCY-099, feature 32: the staff recruitment rows. The shipped chain
 * runs: RolesGuard's grant door, then the route's recruitment capability guard
 * over the stored grant source. No `user_roles` row exists for anyone.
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
import { SCHOOL_GRANT_DOOR_KEY } from '../../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../../auth/roles.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { RecruitmentCapabilityGuard } from '../../recruitment/recruitment-capability.guard';
import { RecruitmentReadCapabilityGuard } from '../../recruitment/recruitment-read-capability.guard';
import { StoredRecruitmentGrantSource } from '../../recruitment/recruitment-stored-grant.source';
import {
  routeContext,
  routeGuards,
} from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  reflector,
  requireGuard,
  same,
  SESSION_ID,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveRecruitmentStoredGrant: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const Guard = routeGuards(route).includes(RecruitmentReadCapabilityGuard)
    ? RecruitmentReadCapabilityGuard
    : RecruitmentCapabilityGuard;
  requireGuard(route, Guard);
  const [capability] = [
    reflector.getAllAndOverride<string | string[]>(SCHOOL_GRANT_DOOR_KEY, [
      route.handler,
      route.controller,
    ]),
  ].flat();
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
      user: { sub: PERSON, tenant_id: TENANT, sessionId: SESSION_ID, ...user },
      headers: {},
      params: {},
      query: {},
      body: {},
      ...extra,
    } as { organizationScope?: { organizationIds: string[] } };
    const prisma = w.db as unknown as PrismaService;
    const context = routeContext(route, req);
    return outcome(
      async () => {
        await new RolesGuard(reflector, prisma).canActivate(context);
        return new Guard(
          reflector,
          new StoredRecruitmentGrantSource(prisma),
        ).canActivate(context);
      },
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const sibling: Record<string, Extra> = {
    siblingQuery: { query: { organization_id: SIBLING } },
    siblingBody: { body: { organization_id: SIBLING } },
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
  actual.noSecondFactor = await decide(world(TENANT, false));
  held.w.revoke(held.named);
  actual.afterRevocation = await decide(held);
  const needsFactor = SCHOOL_CAPABILITIES[capability]?.mfa === 'REQUIRED';
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      ...same(Object.keys(sibling), '404'),
      foreignTenant: '403',
      impersonated: '403',
      noSecondFactor: needsFactor
        ? '403 SECURITY.STEP_UP.REQUIRED'
        : `ADMIT:${SCHOOL}`,
      afterRevocation: '403',
    },
  };
};
