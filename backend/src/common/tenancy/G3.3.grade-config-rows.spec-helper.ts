/**
 * Feature 90 FR-029: the grade configuration reads are decided by the real
 * RolesGuard on school role labels. The configuration is tenant-wide, so a
 * role held at one school admits. The guard itself does not look at
 * impersonation: support access is refused before it, by the session strategy
 * (INV-AUTHZ-351), and this row records that the guard alone admits.
 */
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { GpaRuleController } from '../../grades/gpa-rule.controller';
import { GradingScaleVersionController } from '../../grades/grading-scale-version.controller';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import {
  LEAF_A1,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';

export const proveGradeConfigRead: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  if (route.controller === GpaRuleController)
    requireHandler(route, GpaRuleController, 'currentRule');
  else requireHandler(route, GradingScaleVersionController, 'currentVersion');
  const rows: Record<string, unknown>[] = [];
  const prisma = liveSnapshotPrisma(TENANT_A, {
    user_roles: table(rows, []),
    organizations: table([], []),
    schools: table([], []),
  });
  const decide = async (extra: Extra = {}) => {
    const roles = await fromModule(RolesGuard, prisma);
    const context = routeContext(route, sessionRequest(route, extra));
    return outcome(() => roles.canActivate(context));
  };
  const row = (tenant_id: string, role: string) => ({
    user_id: PRINCIPAL_A1,
    tenant_id,
    role,
    organization_id: LEAF_A1,
  });
  rows.push(row(TENANT_B, 'admin'));
  const foreignTenant = await decide();
  rows.splice(0, rows.length, row(TENANT_A, 'teacher'));
  const otherRole = await decide();
  rows.splice(0, rows.length, row(TENANT_A, 'admin'));
  const actual: Record<string, string> = {
    positive: await decide(),
    otherRole,
    foreignTenant,
    suppliedTenant: await decide({ headers: { 'x-tenant-id': TENANT_B } }),
    impersonatedAtGuard: await decide(IMPERSONATED),
    beforeRevocation: await decide(),
  };
  rows.splice(0, rows.length);
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      otherRole: '403',
      foreignTenant: '403',
      suppliedTenant: '403',
      impersonatedAtGuard: 'ADMIT',
      beforeRevocation: 'ADMIT',
      afterRevocation: '403',
    },
  };
};
