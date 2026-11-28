/**
 * The practice-stack namespace (practice-release-stack.helper.ts): practice
 * material boots only on a stack explicitly marked as practice, a marked stack
 * refuses every non-practice policy, and no policy may mix the two. Evidence
 * that never satisfies RELEASE-AUTH-AC-012.
 */
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
  practiceStackFindings,
} from './practice-release-stack.helper';
import type { BootPolicy, DeploymentTarget } from './release-authority.types';
import {
  TEST_TARGET,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const PRACTICE_TARGET: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'practice-host-1',
  environment: 'practice-local',
};
const MARKED = { [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE };

function practicePolicy(overrides: Partial<BootPolicy> = {}): BootPolicy {
  return testPolicy(
    [
      { signer: testSigner('practice-owner-1'), roles: ['PROFILE_SIGNER'] },
      { signer: testSigner('practice-root-1'), roles: ['RECOVERY_ROOT'] },
    ],
    {
      key_registry_root: 'practice-key-registry-root',
      recovery_root: 'practice-root-1',
      deployment_targets: [PRACTICE_TARGET],
      ...overrides,
    },
  );
}

describe('practice release stack namespace', () => {
  it('a practice policy on a marked practice stack has no finding', () => {
    expect(
      practiceStackFindings(practicePolicy(), PRACTICE_TARGET, MARKED),
    ).toEqual([]);
  });

  it('a practice policy on a stack that is not marked is refused', () => {
    expect(
      practiceStackFindings(practicePolicy(), PRACTICE_TARGET, {}),
    ).toEqual(['PRACTICE_STACK_NOT_MARKED']);
  });

  it('a marker with any other value is invalid and does not mark the stack', () => {
    expect(
      practiceStackFindings(practicePolicy(), PRACTICE_TARGET, {
        [PRACTICE_STACK_MARKER]: 'true',
      }),
    ).toEqual(['PRACTICE_STACK_MARKER_INVALID', 'PRACTICE_STACK_NOT_MARKED']);
  });

  it('a marked stack refuses a non-practice (real-format) policy', () => {
    const real = testPolicy([
      { signer: testSigner('owner-root'), roles: ['RECOVERY_ROOT'] },
    ]);
    expect(practiceStackFindings(real, PRACTICE_TARGET, MARKED)).toEqual([
      'PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY',
    ]);
  });

  it('the marker outside a practice target environment is refused', () => {
    expect(
      practiceStackFindings(practicePolicy(), TEST_TARGET, MARKED),
    ).toEqual(['PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET']);
    expect(practiceStackFindings(practicePolicy(), null, MARKED)).toEqual([
      'PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET',
    ]);
  });

  it('the marker on Vercel is refused even with a practice target', () => {
    for (const hosted of [{ VERCEL: '1' }, { VERCEL_ENV: 'preview' }]) {
      expect(
        practiceStackFindings(practicePolicy(), PRACTICE_TARGET, {
          ...MARKED,
          ...hosted,
        }),
      ).toEqual(['PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET']);
    }
  });

  it('a policy that mixes practice and real names is refused', () => {
    const mixedKey = testPolicy(
      [
        { signer: testSigner('practice-owner-1'), roles: ['PROFILE_SIGNER'] },
        { signer: testSigner('real-root'), roles: ['RECOVERY_ROOT'] },
      ],
      {
        key_registry_root: 'practice-key-registry-root',
        recovery_root: 'real-root',
        deployment_targets: [PRACTICE_TARGET],
      },
    );
    expect(practiceStackFindings(mixedKey, PRACTICE_TARGET, MARKED)).toEqual([
      'PRACTICE_POLICY_MIXED',
    ]);
    const mixedTarget = practicePolicy({
      deployment_targets: [PRACTICE_TARGET, TEST_TARGET],
    });
    expect(practiceStackFindings(mixedTarget, PRACTICE_TARGET, MARKED)).toEqual(
      ['PRACTICE_POLICY_MIXED'],
    );
  });

  it('a real policy that merely binds a practice-named target is practice material', () => {
    const real = testPolicy(
      [{ signer: testSigner('owner-root'), roles: ['RECOVERY_ROOT'] }],
      { deployment_targets: [PRACTICE_TARGET] },
    );
    expect(practiceStackFindings(real, PRACTICE_TARGET, {})).toEqual([
      'PRACTICE_POLICY_MIXED',
      'PRACTICE_STACK_NOT_MARKED',
    ]);
  });

  it('a practice environment on a Vercel target is never practice throughout', () => {
    const vercel = practicePolicy({
      deployment_targets: [
        { kind: 'VERCEL', project_id: 'p', environment: 'practice-local' },
      ],
    });
    expect(practiceStackFindings(vercel, PRACTICE_TARGET, MARKED)).toEqual([
      'PRACTICE_POLICY_MIXED',
    ]);
  });

  it('a policy without practice-named targets but practice keys is mixed', () => {
    const realTarget = practicePolicy({ deployment_targets: [TEST_TARGET] });
    expect(practiceStackFindings(realTarget, PRACTICE_TARGET, MARKED)).toEqual([
      'PRACTICE_POLICY_MIXED',
    ]);
  });

  it('a real policy on an unmarked real stack is untouched', () => {
    const real = testPolicy([
      { signer: testSigner('owner-root'), roles: ['RECOVERY_ROOT'] },
    ]);
    expect(practiceStackFindings(real, TEST_TARGET, {})).toEqual([]);
  });
});
