/**
 * INV-TENANCY-099: rows of the operator screens' list reads (feature 08
 * FR-013). A live roster entry and stored grant decide them, never the tenant
 * of the caller; a support session is refused first.
 */
import { OperatorChoicesController } from '../../cohort-profiles/operator-choices.controller';
import { OperatorChoicesService } from '../../cohort-profiles/operator-choices.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import {
  fromModule,
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const PLATFORM_OPERATOR: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
};

export const proveOperatorChoices: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const list = route.binding.endsWith('/schools') ? 'schools' : 'profiles';
  requireHandler(route, OperatorChoicesController, list);
  const held = new Set([PRINCIPAL_A1]);
  let reads = 0;
  const rows = () => {
    reads += 1;
    return Promise.resolve([]);
  };
  const service = await fromModule(
    OperatorChoicesService,
    { tenants: { findMany: rows }, release_manifests: { findMany: rows } },
    [
      {
        provide: AuthoritySourceResolver,
        useValue: {
          holdsAsOperator: (who: string) => Promise.resolve(held.has(who)),
        },
      },
    ],
  );
  const controller = await fromModule(OperatorChoicesController, {}, [
    { provide: OperatorChoicesService, useValue: service },
  ]);
  const decide = async (extra: Extra = PLATFORM_OPERATOR) => {
    reads = 0;
    const req = sessionRequest(route, extra) as never;
    const answer = await outcome(() => controller[list](req, {}));
    return `${answer} reads=${reads}`;
  };
  const actual: Record<string, string> = {
    positive: await decide(),
    schoolAdministrator: await decide({
      user: { sub: ADMIN_A, tenant_id: TENANT_A },
    }),
    impersonated: await decide(IMPERSONATED),
  };
  held.clear();
  actual.afterRevocation = await decide();
  const refused = `403 ${ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED} reads=0`;
  return {
    actual,
    expected: {
      positive: 'ADMIT reads=1',
      schoolAdministrator: refused,
      impersonated: '403 reads=0',
      afterRevocation: refused,
    },
  };
};
