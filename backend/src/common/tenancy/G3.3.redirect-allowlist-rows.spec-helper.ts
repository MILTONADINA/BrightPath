/**
 * INV-TENANCY-099: rows of the redirect allowlist routes (feature 33 FR-032).
 * The real PlatformOperatorGrantGuard decides them over stored grant rows.
 */
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  asRoot,
  grantStoreFake,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { RedirectAllowlistLifecycleController } from '../security-content/redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from '../security-content/redirect-allowlist-lifecycle.service';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveRedirectAllowlistOperator: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  // The writes also pass RedirectOperatorDutyGuard (roster duty; no accepted
  // review on file, ledger BM-402); the live grant below refuses first.
  requireGuard(route, PlatformOperatorGrantGuard);
  requireHandler(
    route,
    RedirectAllowlistLifecycleController,
    'draft',
    'publish',
    'end',
    'drafts',
    'versions',
    'inForce',
  );
  const store = grantStoreFake();
  const stored = seedOperator(store, { principal_id: PRINCIPAL_A1 });
  const guard = await fromModule(PlatformOperatorGrantGuard, asRoot(store));
  const decide = (extra: Extra) => {
    const req = sessionRequest(route, extra);
    return outcome(() =>
      guard.canActivate({
        switchToHttp: () => ({ getRequest: () => req }),
      } as never),
    );
  };
  const operator: Extra = { user: { sub: PRINCIPAL_A1, tenant_id: null } };
  const actual: Record<string, string> = {
    positive: await decide(operator),
    schoolAccount: await decide({
      user: { sub: ADMIN_A, tenant_id: TENANT_A },
    }),
  };
  // A support session is refused by the real handler, operator grant or not.
  const controller = await fromModule(
    RedirectAllowlistLifecycleController,
    {},
    [
      {
        provide: RedirectAllowlistLifecycleService,
        useValue: { listDrafts: () => Promise.resolve({}) },
      },
    ],
  );
  actual.impersonated = await outcome(() =>
    controller.drafts(
      { surface: 'portal' } as never,
      sessionRequest(route, {
        user: { ...operator.user, actorSub: ADMIN_A },
      }) as never,
    ),
  );
  store.platform_grant_revocations.rows.push({ grant_id: stored.id });
  actual.afterRevocation = await decide(operator);
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      schoolAccount: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
