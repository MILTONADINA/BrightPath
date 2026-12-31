/**
 * INV-TENANCY-099: the payroll bank-file routes ADMIT NOBODY in the shipped
 * wiring: the real PayrollCapabilityGuard asks the grant source StaffModule
 * binds, and that source grants nothing (OWNER-GRANT-001, payroll is switched
 * off). The `shipped` answer proves that refusal with no source replaced. The
 * other answers bind a test source to that port only, to show what the guard
 * does with it; they claim no admission. The guard makes NO impersonation
 * refusal of its own, so no impersonation answer is claimed for a source that
 * grants.
 */
import {
  PayrollCapabilityGuard,
  PAYROLL_GRANT_SOURCE,
  type PayrollGrantSource,
} from '../../staff/payroll/payroll-capability.guard';
import { PayrollExportController } from '../../staff/payroll.export.controller';
import { StaffModule } from '../../staff/staff.module';
import {
  LEAF_A1,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  requireHandler,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** The class StaffModule binds to the grant token, never one named here. */
function shippedGrantSource(): PayrollGrantSource {
  const providers = Reflect.getMetadata('providers', StaffModule) as {
    provide?: unknown;
    useClass?: new () => PayrollGrantSource;
  }[];
  const bound = providers.filter((p) => p?.provide === PAYROLL_GRANT_SOURCE);
  const Source = bound[0]?.useClass;
  if (bound.length !== 1 || !Source)
    throw new Error('StaffModule must bind one payroll grant source class');
  return new Source();
}

/** Holds only what was put in it, for exactly that tenant and person. */
function testSource() {
  const held = new Set<string>([`${TENANT_A} ${PRINCIPAL_A1} payroll.export`]);
  const source: PayrollGrantSource = {
    schoolsHolding: ({ tenantId, principalId, capability }) =>
      Promise.resolve(
        held.has(`${tenantId} ${principalId} ${capability}`) ? [LEAF_A1] : [],
      ),
  };
  return { source, revoke: () => held.clear() };
}

export const provePayrollShippedRefusal: Prover = async (route) => {
  requireGuard(route, PayrollCapabilityGuard);
  requireHandler(route, PayrollExportController, 'generate', 'retrieve');
  const decide = (source: PayrollGrantSource, extra: Extra = {}) => {
    const req: ReturnType<typeof sessionRequest> & {
      organizationScope?: { organizationIds: string[] };
    } = sessionRequest(route, extra);
    const guard = new PayrollCapabilityGuard(reflector, source);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const test = testSource();
  const actual: Record<string, string> = {
    shipped: await decide(shippedGrantSource()),
    positive: await decide(test.source),
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(test.source, extra);
  actual.foreignTenant = await decide(test.source, {
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B },
  });
  test.revoke();
  actual.afterRevocation = await decide(test.source);
  return {
    actual,
    expected: {
      shipped: '403',
      positive: `ADMIT:${LEAF_A1}`,
      // Naming the sibling school never puts it in scope.
      ...same(Object.keys(NAMES_SIBLING), `ADMIT:${LEAF_A1}`),
      foreignTenant: '403',
      afterRevocation: '403',
    },
  };
};
