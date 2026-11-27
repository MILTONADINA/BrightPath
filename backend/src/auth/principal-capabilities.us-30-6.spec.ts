import {
  composeCustomRole,
  delegableOperationIds,
} from './principal-custom-role.helper';
import { deriveDelegableSet } from './principal-capabilities.helper';
import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { PRINCIPAL_DISABLED_OPERATIONS } from '../common/capabilities/principal-capabilities.capabilities';
import {
  ADMIN,
  NOW,
  SCHOOL_A,
  T1,
  TEACHER,
  adminGrant,
  grant,
} from './principal-capabilities.spec-helper';

/** US-30.6 (SC-006): a composed role never loses an explicit denial; the composer exposes no non-delegable operation. */
describe('US-30.6 custom role composition preserves every restriction', () => {
  const set = deriveDelegableSet([adminGrant()], {
    tenantId: T1,
    grantorId: ADMIN,
    scopeKind: 'SCHOOL',
    organizationId: SCHOOL_A,
    at: NOW,
    mfaVerified: true,
  });

  it('is post-V1 and disabled until enabled', () => {
    expect(
      PRINCIPAL_DISABLED_OPERATIONS.has('access.custom_role.compose'),
    ).toBe(true);
  });

  it('grants issued from the composed components still deny the safeguarded purpose', () => {
    const role = composeCustomRole(
      [
        {
          operations: ['access.grant.read'],
          purposes: [],
          forbidden_purposes: ['learner_safeguarding'],
        },
        {
          operations: ['access.grant.read'],
          purposes: [],
          forbidden_purposes: [],
        },
      ],
      set,
    );
    const grants = role.components.map((c) =>
      grant({ principal_id: TEACHER, ...c }),
    );
    const decision = decideAuthority(grants, {
      tenantId: T1,
      principalId: TEACHER,
      organizationId: SCHOOL_A,
      operationId: 'access.grant.read',
      at: NOW,
      context: {
        path: 'request',
        mfaVerified: false,
        purpose: 'learner_safeguarding',
      },
    });
    expect(decision.allowed).toBe(false);
  });

  it('every operation the composer offers is in the actor delegable set', () => {
    const offered = delegableOperationIds(set);
    expect(
      offered.every((o) => set.operations.some((d) => d.operationId === o)),
    ).toBe(true);
    expect(offered).not.toContain('access.tenant_grant.issue');
  });
});
