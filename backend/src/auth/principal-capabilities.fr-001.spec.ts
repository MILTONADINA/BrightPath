import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  HOUR,
  NOW,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

/** FR-001: authority is per catalogued operation, scope and effective dates; no wildcard, no rank. */
describe('FR-001 role names never create universal authority', () => {
  const query = {
    tenantId: T1,
    principalId: ADMIN,
    organizationId: SCHOOL_A,
    operationId: 'access.grant.read',
    at: NOW,
    context: { path: 'request' as const, mfaVerified: false },
  };

  it('denies a principal with no grant whatever label they carry (the policy takes no label input)', () => {
    expect(decideAuthority([], query)).toEqual(
      expect.objectContaining({ allowed: false, reason: 'NO_GRANT' }),
    );
  });

  it('never treats a wildcard or rank-like operation entry as authority', () => {
    for (const ops of [
      ['*'],
      ['access.*'],
      ['owner'],
      ['platform_admin'],
      ['rank:0'],
    ]) {
      expect(decideAuthority([grant({ operations: ops })], query).allowed).toBe(
        false,
      );
    }
  });

  it('allows exactly the catalogued operation named in a live grant and returns the grant id', () => {
    const g = grant();
    expect(decideAuthority([g], query)).toEqual(
      expect.objectContaining({ allowed: true, grantId: g.id }),
    );
  });

  it('does not allow before effective_from or at/after effective_to', () => {
    const future = grant({ effective_from: new Date(NOW.getTime() + HOUR) });
    const ended = grant({ effective_to: NOW });
    expect(decideAuthority([future], query).allowed).toBe(false);
    expect(decideAuthority([ended], query).allowed).toBe(false);
  });

  it('does not let a grant for one operation open another', () => {
    const g = grant({ operations: ['access.grant.read'] });
    expect(
      decideAuthority([g], {
        ...query,
        operationId: 'access.grant.revoke',
        context: { path: 'request', mfaVerified: true },
      }).allowed,
    ).toBe(false);
  });
});
