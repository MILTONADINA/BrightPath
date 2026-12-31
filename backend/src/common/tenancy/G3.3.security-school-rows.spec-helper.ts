/**
 * INV-TENANCY-099, feature 33 AC-SCHOOL-LIST: the security school list. The
 * real guard list, controller and grant reader over stored grant rows.
 */
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { SecuritySchoolsController } from '../../security-ops/security-schools.controller';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';

const CAPABILITY = 'security.visitor.record';

async function ask(
  route: CompiledRoute,
  w: GrantWorld,
  user: Record<string, unknown> = {},
): Promise<string> {
  const controller = await fromModule(SecuritySchoolsController, w.db);
  let ids = '';
  return outcome(
    async () => {
      const page = await route.handler.call(controller, {
        user: { sub: PERSON, tenant_id: TENANT, ...user },
      });
      ids = (page as { data: { id: string }[] }).data
        .map((row) => (row.id === SCHOOL ? 'A1' : 'A2'))
        .sort()
        .join(',');
    },
    () => `ADMIT:${ids}`,
  );
}

const holding = () => {
  const w = grantWorld();
  return { w, row: w.named(CAPABILITY) };
};

export const proveSecuritySchoolList: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, SecuritySchoolsController, 'list');
  const sibling = grantWorld();
  sibling.grant({
    organization_id: SIBLING,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  sibling.named(CAPABILITY, { organization_id: SIBLING });
  const foreign = grantWorld();
  foreign.named(CAPABILITY, { tenant_id: OTHER_TENANT });
  const live = holding();
  const actual: RowResult['actual'] = {
    positive: await ask(route, holding().w),
    sibling: await ask(route, sibling),
    foreignTenant: await ask(route, foreign),
    impersonated: await ask(route, holding().w, {
      actorSub: '30000000-0000-4000-8000-000000000009',
      impersonationSessionId: '50000000-0000-4000-8000-000000000001',
    }),
    beforeRevocation: await ask(route, live.w),
  };
  live.w.revoke(live.row);
  actual.afterRevocation = await ask(route, live.w);
  return {
    actual,
    expected: {
      positive: 'ADMIT:A1',
      sibling: 'ADMIT:A2',
      foreignTenant: 'ADMIT:',
      impersonated: '403 SECURITY.SCOPE.SCHOOL_REQUIRED',
      beforeRevocation: 'ADMIT:A1',
      afterRevocation: 'ADMIT:',
    },
  };
};
