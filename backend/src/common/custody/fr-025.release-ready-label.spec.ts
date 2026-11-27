import {
  REQUIRED_RECEIPTS,
  ReleaseReceipt,
  readinessLabel,
  tlsOwnershipProved,
} from './release-readiness.policy';
import { completeDefinition } from './readiness-definition.fixture';

describe('FR-025 a local green artifact is not release-ready', () => {
  const def = completeDefinition();
  const all: ReleaseReceipt[] = REQUIRED_RECEIPTS.map((kind) => ({
    kind,
    artifactDigest: def.artifactDigest,
    verified: true,
  }));

  it('with no receipts the artifact is NOT_RELEASE_READY', () => {
    const r = readinessLabel(def, []);
    expect(r.label).toBe('NOT_RELEASE_READY');
    expect(r.missing).toContain('receipt:SIGNING');
    expect(r.missing).toContain('receipt:LEGAL');
  });

  it('receipts for another artifact digest do not count', () => {
    const other = all.map((r) => ({
      ...r,
      artifactDigest: `sha256:${'b'.repeat(64)}`,
    }));
    expect(readinessLabel(def, other).label).toBe('NOT_RELEASE_READY');
  });

  it('an unverified receipt does not count', () => {
    const r = all.map((x) =>
      x.kind === 'ACTIVATION' ? { ...x, verified: false } : x,
    );
    expect(readinessLabel(def, r).missing).toEqual(['receipt:ACTIVATION']);
  });

  it('all verified receipts for the exact artifact make it RELEASE_READY', () => {
    expect(readinessLabel(def, all)).toEqual({
      label: 'RELEASE_READY',
      missing: [],
    });
  });

  it('a configured hostname alone does not prove TLS ownership', () => {
    expect(
      tlsOwnershipProved({
        hostnameConfigured: true,
        certificateChainVerified: false,
        ownershipChallengePassed: false,
      }),
    ).toBe(false);
    expect(
      tlsOwnershipProved({
        hostnameConfigured: true,
        certificateChainVerified: true,
        ownershipChallengePassed: true,
      }),
    ).toBe(true);
  });
});
