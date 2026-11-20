import {
  FILE_PROXY_PROVISIONAL_BOUNDARY,
  REVOCATION_BOUNDARY_STATEMENT,
  boundaryReached,
  deliveredBytesNotice,
  irrecoverableExposure,
  validateBoundaryDeclaration,
} from './file-exposure-boundary.policy';
import {
  FileProxyRevalidationGate,
  directCapabilityHonouredByProvider,
  directCapabilityRevocationEffect,
  type DirectBearerCapability,
  type FileAuthorityBinding,
} from './file-proxy-revalidation.policy';

/** Credited proofs for BP-FILE-REVOCATION-BOUNDARY-001 (one title per row). */
const bound: FileAuthorityBinding = Object.freeze({
  principalId: 'pr-1',
  relationshipId: 'rel-1',
  tenantId: 'ten-1',
  schoolId: 'sch-1',
  purpose: 'REPORT_READ',
  objectKey: 'obj-9',
  objectVersion: 'v3',
  profileGeneration: 2,
});
const decl = { profileId: 'prof-1', maxBytes: 50, maxMillis: 500 };

describe('BP-FILE-REVOCATION-BOUNDARY-001 file revocation boundary credited rows', () => {
  it('BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN: the proxy stops at the next boundary after revocation while a direct capability stays fetchable until expiry', async () => {
    let current: FileAuthorityBinding | null = bound;
    const gate = new FileProxyRevalidationGate(
      bound,
      decl,
      async () => current,
      () => 0,
    );
    expect(await gate.beforeFirstByte()).toMatchObject({ proceed: true });
    expect(await gate.beforeChunk(50)).toMatchObject({ proceed: true });
    gate.recordDelivered(50);
    current = { ...bound, relationshipId: 'rel-2' }; // relationship swapped
    expect(await gate.beforeChunk(1)).toMatchObject({
      proceed: false,
      reason: 'MISMATCH',
      dimensions: ['RELATIONSHIP'],
      deliveredBytes: 50,
    });
    expect(gate.isStopped).toBe(true);

    const direct: DirectBearerCapability = {
      kind: 'DIRECT_BEARER',
      binding: bound,
      issuedAt: new Date('2026-11-12T10:00:00Z'),
      expiresAt: new Date('2026-11-12T10:05:00Z'),
      providerInvalidation: 'UNSUPPORTED',
    };
    expect(directCapabilityRevocationEffect(direct)).toMatchObject({
      continuousRecheck: false,
      fetchableUntil: 'EXPIRY',
    });
    expect(
      directCapabilityHonouredByProvider(
        direct,
        new Date('2026-11-12T10:04:59Z'),
        true,
      ),
    ).toBe(true);
    expect(
      directCapabilityHonouredByProvider(
        direct,
        new Date('2026-11-12T10:05:00Z'),
        true,
      ),
    ).toBe(false);
  });

  it('BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN: a profile must declare the exposure bound and no copy claims recall of delivered bytes', () => {
    expect(validateBoundaryDeclaration(null).ok).toBe(false);
    expect(validateBoundaryDeclaration({ ...decl, maxMillis: 0 }).ok).toBe(
      false,
    );
    expect(validateBoundaryDeclaration(decl)).toEqual({
      ok: true,
      declaration: decl,
    });
    expect(boundaryReached(decl, 49, 499)).toBe(false);
    expect(boundaryReached(decl, 50, 0)).toBe(true);
    expect(boundaryReached(decl, 0, 500)).toBe(true);
    expect(FILE_PROXY_PROVISIONAL_BOUNDARY.status).toBe(
      'PROVISIONAL_PLANNING_TARGET',
    );
    expect(irrecoverableExposure(decl).recallable).toBe(false);
    expect(deliveredBytesNotice('09:15')).toContain('cannot be recalled');
    expect(REVOCATION_BOUNDARY_STATEMENT.claimsImmediateRevocation).toBe(false);
  });
});
