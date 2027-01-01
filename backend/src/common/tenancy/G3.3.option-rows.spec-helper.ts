import { OptionsController } from '../../billing/options.controller';
import { OptionLearnerGuard } from '../../billing/option-learner.guard';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveLinkedOption: Prover = async (route) => {
  requireHandler(route, OptionsController, 'mine', 'propose');
  requireGuard(route, OptionLearnerGuard);
  let revoked = false;
  const student = {
    id: PRINCIPAL_A1,
    tenant_id: TENANT_A,
    organization_id: LEAF_A1,
    profile_id: PRINCIPAL_A1,
    deleted_at: null,
    current_status: 'active',
  };
  const guard = await fromModule(OptionLearnerGuard, {
    students: {
      findFirst: ({ where }: { where: Partial<typeof student> }) =>
        !revoked &&
        Object.entries(where).every(
          ([key, value]) => student[key as keyof typeof student] === value,
        )
          ? student
          : null,
    },
  });
  const decide = (school: string, extra: Extra = {}) => {
    const input = { organizationId: school, studentId: student.id };
    const req = sessionRequest(route, { query: input, body: input, ...extra });
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  const actual = {
    positive: await decide(LEAF_A1),
    sibling: await decide(LEAF_A2),
    foreignTenant: await decide(LEAF_A1, {
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B },
    }),
    other: await decide(LEAF_A1, {
      user: { sub: LEAF_A2, tenant_id: TENANT_A },
    }),
    impersonated: await decide(LEAF_A1, IMPERSONATED),
    beforeRevocation: await decide(LEAF_A1),
  };
  revoked = true;
  return {
    actual: { ...actual, afterRevocation: await decide(LEAF_A1) },
    expected: {
      positive: 'ADMIT',
      sibling: '403',
      foreignTenant: '403',
      other: '403',
      impersonated: '403',
      beforeRevocation: 'ADMIT',
      afterRevocation: '403',
    },
  };
};
