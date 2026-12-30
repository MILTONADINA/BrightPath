import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { composeCustomRole } from './principal-custom-role.helper';
import { type DelegableSet } from './principal-capabilities.helper';
import {
  ADMIN,
  NOW,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

const delegable = (ops: string[]): DelegableSet => ({
  canIssue: true,
  scopeKind: 'SCHOOL',
  organizationId: SCHOOL_A,
  authorityStamp: 'x'.repeat(64),
  operations: ops.map((operationId) => ({
    operationId,
    scopeKind: 'SCHOOL',
    organizationId: SCHOOL_A,
    forbiddenPurposes: [],
    purposes: [],
    effectiveTo: null,
    mfaCondition: 'NONE',
    grantId: 'g',
  })),
});

/** FR-007: composing two grants never erases a restrictive condition by union. */
describe('FR-007 restriction-preserving composition', () => {
  it('carries a safeguarded-purpose denial onto every component', () => {
    const composed = composeCustomRole(
      [
        {
          operations: ['access.grant.read'],
          purposes: [],
          forbidden_purposes: ['learner_safeguarding'],
        },
        {
          operations: ['access.grant.read'],
          purposes: ['learner_safeguarding', 'teaching'],
          forbidden_purposes: [],
        },
      ],
      delegable(['access.grant.read']),
    );
    for (const c of composed.components)
      expect(c.forbidden_purposes).toContain('learner_safeguarding');
    expect(composed.components[1].purposes).toEqual(['teaching']);
  });

  it('the policy keeps an explicit denial even when another grant allows the purpose', () => {
    const forbidding = grant({ forbidden_purposes: ['learner_safeguarding'] });
    const allowing = grant({ purposes: ['learner_safeguarding'] });
    const decision = decideAuthority([allowing, forbidding], {
      tenantId: T1,
      principalId: ADMIN,
      organizationId: SCHOOL_A,
      operationId: 'access.grant.read',
      at: NOW,
      context: {
        path: 'request',
        mfaVerified: false,
        purpose: 'learner_safeguarding',
      },
    });
    expect(decision).toEqual(
      expect.objectContaining({ allowed: false, reason: 'PURPOSE_FORBIDDEN' }),
    );
  });

  it('refuses a component whose only allowed purposes are forbidden elsewhere', () => {
    expect(() =>
      composeCustomRole(
        [
          {
            operations: ['access.grant.read'],
            purposes: ['learner_safeguarding'],
            forbidden_purposes: [],
          },
          {
            operations: ['access.grant.read'],
            purposes: [],
            forbidden_purposes: ['learner_safeguarding'],
          },
        ],
        delegable(['access.grant.read']),
      ),
    ).toThrow();
  });
});
