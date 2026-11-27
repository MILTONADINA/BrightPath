import {
  FILE_PROXY_PROVISIONAL_BOUNDARY,
  REVOCATION_BOUNDARY_STATEMENT,
  boundaryReached,
  deliveredBytesNotice,
  irrecoverableExposure,
  validateBoundaryDeclaration,
} from './file-exposure-boundary.policy';

describe('FR-011 profile-declared file exposure boundary', () => {
  const decl = { profileId: 'p1', maxBytes: 1024, maxMillis: 1000 };

  it('refuses a missing declaration (no file read can be enabled)', () => {
    expect(validateBoundaryDeclaration(null)).toEqual({
      ok: false,
      reason: 'MISSING',
    });
    expect(validateBoundaryDeclaration({ ...decl, profileId: '' })).toEqual({
      ok: false,
      reason: 'MISSING',
    });
  });

  it('refuses non-positive and non-integer budgets', () => {
    expect(validateBoundaryDeclaration({ ...decl, maxBytes: 0 }).ok).toBe(
      false,
    );
    expect(validateBoundaryDeclaration({ ...decl, maxMillis: -1 }).ok).toBe(
      false,
    );
    expect(validateBoundaryDeclaration({ ...decl, maxBytes: 1.5 })).toEqual({
      ok: false,
      reason: 'NOT_INTEGER',
    });
  });

  it('accepts a complete declaration', () => {
    expect(validateBoundaryDeclaration(decl)).toEqual({
      ok: true,
      declaration: decl,
    });
  });

  it('reaches a boundary on whichever budget is hit first', () => {
    expect(boundaryReached(decl, 1023, 999)).toBe(false);
    expect(boundaryReached(decl, 1024, 0)).toBe(true);
    expect(boundaryReached(decl, 0, 1000)).toBe(true);
  });

  it('marks the provisional value as a planning target, not a claim', () => {
    expect(FILE_PROXY_PROVISIONAL_BOUNDARY.status).toBe(
      'PROVISIONAL_PLANNING_TARGET',
    );
    expect(FILE_PROXY_PROVISIONAL_BOUNDARY.maxBytes).toBe(1048576);
    expect(FILE_PROXY_PROVISIONAL_BOUNDARY.maxMillis).toBe(30000);
  });

  it('never states that delivered bytes are recalled', () => {
    expect(irrecoverableExposure(decl).recallable).toBe(false);
    expect(deliveredBytesNotice('10:02')).toBe(
      'This file was shared at 10:02; copies already downloaded cannot be recalled.',
    );
    expect(REVOCATION_BOUNDARY_STATEMENT.claimsImmediateRevocation).toBe(false);
    expect(REVOCATION_BOUNDARY_STATEMENT.audit).toMatch(/not recalled/);
    expect(REVOCATION_BOUNDARY_STATEMENT.incident).toMatch(/disclosed/);
  });
});
