import { evaluateDeviceSignal } from '../graph-security-operations-incidents-policy-helper';

const policy = {
  policyId: 'device-risk-native',
  policyVersion: '2026-11-10.1',
  responseRef: 'profile://native/device-risk/notice',
  falsePositivePath: 'support://device-integrity/false-positive',
  recovery: 'accessible-identity-recovery',
};

describe('FR-005 a policy-specific device-risk response records its own authority', () => {
  it('FR-005 a complete policy response carries policy id, version, false-positive path and recovery', () => {
    expect(evaluateDeviceSignal({ rooted: true }, policy).response).toEqual({
      policyId: 'device-risk-native',
      policyVersion: '2026-11-10.1',
      responseRef: 'profile://native/device-risk/notice',
      falsePositivePath: 'support://device-integrity/false-positive',
      recovery: 'accessible-identity-recovery',
    });
  });

  it.each([
    'policyId',
    'policyVersion',
    'falsePositivePath',
    'recovery',
    'responseRef',
  ] as const)(
    'FR-005 a policy without %s cannot change any outcome',
    (field) => {
      const v = evaluateDeviceSignal(
        { rooted: true },
        { ...policy, [field]: '' },
      );
      expect(v).toMatchObject({
        response: null,
        policyRefusal: 'policy_incomplete',
        deny: false,
        recoveryAvailable: true,
      });
    },
  );

  it('FR-005 a not-rooted claim triggers no policy response at all', () => {
    expect(evaluateDeviceSignal({ rooted: false }, policy).response).toBeNull();
  });
});
