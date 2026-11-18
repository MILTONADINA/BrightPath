import {
  admitReleaseOperation,
  buildReleaseAdmissionState,
  isManifestInForce,
  UNAVAILABLE_RELEASE_ADMISSION_INPUTS,
  type ActiveReleaseManifest,
  type ReleaseTrustAdmissionInputs,
} from './release-trust-admission.helper';

const NOW = new Date('2026-06-01T12:00:00Z');
const OP = 'fees.invoice.read';
const manifest = (
  o: Partial<ActiveReleaseManifest> = {},
): ActiveReleaseManifest => ({
  state: 'ACTIVE',
  enabled_operations: [OP],
  not_before: new Date('2026-06-01T00:00:00Z'),
  not_after: new Date('2026-06-02T00:00:00Z'),
  ...o,
});
const inputs = (
  o: Partial<ReleaseTrustAdmissionInputs> = {},
): ReleaseTrustAdmissionInputs => ({
  activeManifest: manifest(),
  catalogueOperations: [OP],
  profileEnabledOperations: [OP],
  authorityAvailable: true,
  ...o,
});

describe('isManifestInForce', () => {
  it('is true for an ACTIVE manifest whose window contains now, inclusive at both edges', () => {
    expect(isManifestInForce(manifest(), NOW)).toBe(true);
    expect(
      isManifestInForce(manifest(), new Date('2026-06-01T00:00:00Z')),
    ).toBe(true);
    expect(
      isManifestInForce(manifest(), new Date('2026-06-02T00:00:00Z')),
    ).toBe(true);
  });
  it.each([
    ['no manifest', null, NOW],
    ['revoked', manifest({ state: 'REVOKED' }), NOW],
    ['before window', manifest(), new Date('2026-05-31T23:59:59Z')],
    ['after window', manifest(), new Date('2026-06-02T00:00:01Z')],
    ['invalid now', manifest(), new Date('nope')],
    ['invalid not_before', manifest({ not_before: new Date('x') }), NOW],
    ['invalid not_after', manifest({ not_after: new Date('x') }), NOW],
  ])('is false for %s', (_n, m, now) => {
    expect(isManifestInForce(m, now)).toBe(false);
  });
});

describe('buildReleaseAdmissionState', () => {
  it('exposes the manifest operations only while it is in force', () => {
    expect(
      buildReleaseAdmissionState(inputs(), NOW).manifestEnabledOperations,
    ).toEqual(new Set([OP]));
    expect(
      buildReleaseAdmissionState(
        inputs({ activeManifest: manifest({ state: 'EXPIRED' }) }),
        NOW,
      ).manifestEnabledOperations,
    ).toBeNull();
  });
  it('consumes iterables for the catalogue and profile sets', () => {
    const s = buildReleaseAdmissionState(
      inputs({
        catalogueOperations: new Set(['a']),
        profileEnabledOperations: ['b', 'b'],
      }),
      NOW,
    );
    expect([...s.catalogueOperations]).toEqual(['a']);
    expect([...s.profileEnabledOperations]).toEqual(['b']);
  });
  it('treats anything but literal true as authority unavailable', () => {
    const bad = {
      ...inputs(),
      authorityAvailable: 'true',
    } as unknown as ReleaseTrustAdmissionInputs;
    expect(buildReleaseAdmissionState(bad, NOW).authorityAvailable).toBe(false);
  });
});

describe('admitReleaseOperation', () => {
  it('admits only when manifest, catalogue and profile all agree', () => {
    expect(admitReleaseOperation(OP, inputs(), NOW)).toEqual({
      admitted: true,
    });
  });
  it('a manifest alone never enables an operation', () => {
    expect(
      admitReleaseOperation(OP, inputs({ catalogueOperations: [] }), NOW),
    ).toMatchObject({
      admitted: false,
      code: 'RELEASE.OPERATION.DISABLED',
      status: 404,
    });
    expect(
      admitReleaseOperation(OP, inputs({ profileEnabledOperations: [] }), NOW),
    ).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });
  it('an operation the manifest does not enable is disabled', () => {
    const i = inputs({
      activeManifest: manifest({ enabled_operations: ['other'] }),
    });
    expect(admitReleaseOperation(OP, i, NOW)).toMatchObject({
      admitted: false,
      status: 404,
    });
  });
  it('an out-of-window manifest disables every operation', () => {
    expect(
      admitReleaseOperation(OP, inputs(), new Date('2027-01-01T00:00:00Z')),
    ).toMatchObject({ admitted: false, code: 'RELEASE.OPERATION.DISABLED' });
  });
  it('a failed authority read answers 503 even with everything else present', () => {
    expect(
      admitReleaseOperation(OP, inputs({ authorityAvailable: false }), NOW),
    ).toEqual({
      admitted: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      status: 503,
    });
  });
  it('the canned unavailable inputs admit nothing and are frozen', () => {
    expect(Object.isFrozen(UNAVAILABLE_RELEASE_ADMISSION_INPUTS)).toBe(true);
    expect(
      admitReleaseOperation(OP, UNAVAILABLE_RELEASE_ADMISSION_INPUTS, NOW),
    ).toMatchObject({
      status: 503,
    });
  });
});
