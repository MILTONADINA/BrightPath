/**
 * INV-TENANCY-099: the payroll bank-file routes ADMIT NOBODY in the shipped
 * wiring: the real PayrollCapabilityGuard asks the grant source StaffModule
 * binds, and that source grants nothing (OWNER-GRANT-001, payroll is switched
 * off). These rows claim no admission and replace no source. The guard's
 * school scoping behind them is proved in payroll-capability.guard.admit.spec.ts
 * and payroll-capabilities.spec.ts.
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
  IMPERSONATED,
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

export const provePayrollShippedRefusal: Prover = async (route) => {
  requireGuard(route, PayrollCapabilityGuard);
  requireHandler(route, PayrollExportController, 'generate', 'retrieve');
  const guard = new PayrollCapabilityGuard(reflector, shippedGrantSource());
  const decide = (extra: Extra = {}) => {
    const req = sessionRequest(route, extra);
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  const cases: Record<string, Extra> = {
    caller: {},
    ...NAMES_SIBLING,
    namesOwnSchool: { headers: { 'x-school-id': LEAF_A1 } },
    foreignTenant: {
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B },
    },
    suppliedTenant: {
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
      headers: { 'x-tenant-id': TENANT_B },
    },
    impersonated: IMPERSONATED,
  };
  const actual: Record<string, string> = {};
  for (const [name, extra] of Object.entries(cases))
    actual[name] = await decide(extra);
  return {
    actual,
    expected: same(Object.keys(cases), '403'),
  };
};
