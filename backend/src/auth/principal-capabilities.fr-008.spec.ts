import {
  composeCustomRole,
  delegableOperationIds,
} from './principal-custom-role.helper';
import { deriveDelegableSet } from './principal-capabilities.helper';
import {
  ADMIN,
  NOW,
  SCHOOL_A,
  T1,
  adminGrant,
  grant,
} from './principal-capabilities.spec-helper';

/** FR-008: the composer shows the exact scope and only operations the actor may delegate. */
describe('FR-008 composer exposes only delegable operations', () => {
  const input = {
    tenantId: T1,
    grantorId: ADMIN,
    scopeKind: 'SCHOOL' as const,
    organizationId: SCHOOL_A,
    at: NOW,
    mfaVerified: true,
  };

  it('lists exactly the operations of the actor delegable grants at that school', () => {
    const set = deriveDelegableSet(
      [
        adminGrant(),
        grant({ operations: ['access.exit.fence'], delegable: false }),
      ],
      input,
    );
    expect(set.organizationId).toBe(SCHOOL_A);
    expect(delegableOperationIds(set)).toEqual([
      'access.custom_role.compose',
      'access.exit.fence',
      'access.grant.issue',
      'access.grant.narrow',
      'access.grant.read',
      'access.grant.reinstate',
      'access.grant.revoke',
    ]);
  });

  it('exposes nothing when the actor cannot issue at that school', () => {
    const set = deriveDelegableSet(
      [grant({ operations: ['access.grant.read'], delegable: true })],
      input,
    );
    expect(delegableOperationIds(set)).toEqual([]);
  });

  it('a non-delegated grant contributes nothing', () => {
    const set = deriveDelegableSet([adminGrant({ delegable: false })], input);
    expect(delegableOperationIds(set)).toEqual([]);
  });

  it('refuses composing an operation outside the delegable set (422)', () => {
    const set = deriveDelegableSet(
      [adminGrant({ operations: ['access.grant.issue', 'access.grant.read'] })],
      input,
    );
    expect(() =>
      composeCustomRole(
        [
          {
            operations: ['access.exit.fence'],
            purposes: [],
            forbidden_purposes: [],
          },
        ],
        set,
      ),
    ).toThrow(
      expect.objectContaining({ code: 'ACCESS.OPERATION.NOT_DELEGABLE' }),
    );
  });
});
