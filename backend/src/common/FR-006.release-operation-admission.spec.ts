import {
  decideReleaseAdmission,
  type ReleaseAdmissionState,
} from './release-operation-admission';

/** Feature 08 FR-006 (BP-RELEASE-AC-001, INV-AUTHZ-028, O-53-4): admission fails closed. */
const OP = 'ATTENDANCE_SESSION_OPEN';
const all = new Set([OP]);
const state = (
  over: Partial<ReleaseAdmissionState> = {},
): ReleaseAdmissionState => ({
  authorityAvailable: true,
  manifestEnabledOperations: all,
  catalogueOperations: all,
  profileEnabledOperations: all,
  ...over,
});
const DISABLED = {
  admitted: false,
  code: 'RELEASE.OPERATION.DISABLED',
  status: 404,
};

describe('FR-006 release admission fails closed', () => {
  it('admits only when manifest, catalogue and profile all enable the operation', () => {
    expect(decideReleaseAdmission(OP, state())).toEqual({ admitted: true });
  });

  it.each([
    ['no ACTIVE manifest', { manifestEnabledOperations: null }],
    ['not in the catalogue', { catalogueOperations: new Set<string>() }],
    [
      'not enabled by the manifest',
      { manifestEnabledOperations: new Set<string>() },
    ],
    ['disabled profile row', { profileEnabledOperations: new Set<string>() }],
  ])('refuses with RELEASE.OPERATION.DISABLED when %s', (_n, over) => {
    expect(decideReleaseAdmission(OP, state(over))).toEqual(DISABLED);
  });

  it('answers 503 RELEASE.AUTHORITY.UNAVAILABLE when the authority cannot be read', () => {
    expect(
      decideReleaseAdmission(OP, state({ authorityAvailable: false })),
    ).toEqual({
      admitted: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      status: 503,
    });
  });
});
