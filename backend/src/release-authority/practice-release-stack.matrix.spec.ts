/**
 * Independent verification of the practice-stack guard in the production boot
 * path (production-boot-policy.loader.ts -> practice-release-stack.helper.ts).
 *
 * The full matrix of (boot policy, runtime marker, observed target / hosting
 * signal) is run through the real loader twice: once as it is, and once with
 * the practice check neutralised (the loader as it was before the guard).
 * Two properties must hold for every combination:
 *
 *  1. Refusals only: the new result equals the old result, or it is a refusal
 *     made only of PRACTICE_* findings on an input the old loader let through
 *     verification. The guard never turns a refusal into a pass.
 *  2. The owner's practice-stack paragraph: past verification, a policy that
 *     names any `practice-` key id, root or target environment boots only when
 *     it is practice throughout and SELF_HOSTED, the runtime carries the exact
 *     marker, observes a SELF_HOSTED `practice-` target and shows no hosted
 *     signal; a policy with no practice name boots only when no marker is set.
 *
 * Evidence that never satisfies RELEASE-AUTH-AC-012.
 */
import { readFileSync } from 'node:fs';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
  practiceStackFindings,
} from './practice-release-stack.helper';
import { inspectProductionBoot } from './production-boot-policy.loader';
import { sha256Digest } from './release-authority-canonical.helper';
import type { BootPolicy, DeploymentTarget } from './release-authority.types';
import {
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

jest.mock('node:fs', () => ({
  ...jest.requireActual('node:fs'),
  readFileSync: jest.fn(),
}));

jest.mock('./practice-release-stack.helper', () => {
  const actual = jest.requireActual<
    typeof import('./practice-release-stack.helper')
  >('./practice-release-stack.helper');
  return {
    ...actual,
    practiceStackFindings: jest.fn(actual.practiceStackFindings),
  };
});

const realPracticeStackFindings = jest.requireActual<
  typeof import('./practice-release-stack.helper')
>('./practice-release-stack.helper').practiceStackFindings;

const ROLES = ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'] as const;

const PT: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'practice-host-1',
  environment: 'practice-local',
};
const PT_LOOKALIKE: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'practice-host-1',
  environment: 'Practice-local',
};
const VT_PRACTICE: DeploymentTarget = {
  kind: 'VERCEL',
  project_id: 'prj_practice',
  environment: 'practice-preview',
};

function policy(
  keyId: string,
  registryRoot: string,
  recoveryRoot: string,
  targets: DeploymentTarget[],
): BootPolicy {
  return testPolicy([{ signer: testSigner(keyId), roles: [...ROLES] }], {
    key_registry_root: registryRoot,
    recovery_root: recoveryRoot,
    deployment_targets: targets,
  });
}

const PRACTICE_REG = 'practice-key-registry-root';
const PRACTICE_REC = 'practice-root-1';
const REAL_REG = 'test-key-registry-root';
const REAL_REC = 'test-recovery-root';

const POLICIES: Record<string, BootPolicy> = {
  practice: policy('practice-owner-1', PRACTICE_REG, PRACTICE_REC, [PT]),
  mixedKey: policy('real-owner-1', PRACTICE_REG, PRACTICE_REC, [PT]),
  mixedRegistryRoot: policy('practice-owner-1', REAL_REG, PRACTICE_REC, [PT]),
  mixedRecoveryRoot: policy('practice-owner-1', PRACTICE_REG, REAL_REC, [PT]),
  mixedTarget: policy('practice-owner-1', PRACTICE_REG, PRACTICE_REC, [
    PT,
    TEST_TARGET,
  ]),
  practiceNotSelfHosted: policy(
    'practice-owner-1',
    PRACTICE_REG,
    PRACTICE_REC,
    [PT, VT_PRACTICE],
  ),
  practiceOnVercelOnly: policy('practice-owner-1', PRACTICE_REG, PRACTICE_REC, [
    VT_PRACTICE,
  ]),
  realBindsPracticeTarget: policy('real-owner-1', REAL_REG, REAL_REC, [
    TEST_TARGET,
    PT,
  ]),
  real: policy('real-owner-1', REAL_REG, REAL_REC, [TEST_TARGET]),
  lookalikeCapital: policy(
    'Practice-owner-1',
    'Practice-key-registry-root',
    'Practice-root-1',
    [PT_LOOKALIKE],
  ),
  lookalikeNoHyphen: policy(
    'practiceowner1',
    'practicekeyregistryroot',
    'practiceroot1',
    [TEST_TARGET],
  ),
  lookalikeUnderscore: policy(
    'practice_owner_1',
    'practice_key_registry_root',
    'practice_root_1',
    [TEST_TARGET],
  ),
  // Cyrillic U+0440 for the first letter, and a leading space: not identifiers.
  lookalikeConfusable: policy(
    '\u0440ractice-owner-1',
    PRACTICE_REG,
    PRACTICE_REC,
    [PT],
  ),
  lookalikeWhitespace: policy(' practice-owner-1', PRACTICE_REG, PRACTICE_REC, [
    PT,
  ]),
};

const MARKERS: Record<string, string | undefined> = {
  absent: undefined,
  right: PRACTICE_STACK_MARKER_VALUE,
  true: 'true',
  empty: '',
  leadingSpace: ` ${PRACTICE_STACK_MARKER_VALUE}`,
  upper: PRACTICE_STACK_MARKER_VALUE.toUpperCase(),
  noAc012Suffix: 'practice-evidence-only',
};

const OBSERVED: Record<string, Record<string, string>> = {
  practiceSelfHosted: {
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'practice-host-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'practice-local',
  },
  realSelfHosted: {
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
  },
  realProductionName: {
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'practice-host-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'production',
  },
  lookalikeSelfHosted: {
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'practice-host-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'Practice-local',
  },
  nullTarget: {},
  vercelPractice: {
    VERCEL: '1',
    VERCEL_ENV: 'practice-preview',
    VERCEL_PROJECT_ID: 'prj_practice',
  },
  vercelEnvOnly: {
    VERCEL_ENV: 'practice-preview',
    VERCEL_PROJECT_ID: 'prj_practice',
  },
  vercelFlagOverSelfHostedPractice: {
    VERCEL: '1',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'practice-host-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'practice-local',
  },
};

/** The paragraph's oracle, written independently of the helper. */
const startsPractice = (v: string) => /^practice-/.test(v);
function sameTarget(a: DeploymentTarget, b: DeploymentTarget): boolean {
  if (a.kind !== b.kind || a.environment !== b.environment) return false;
  return a.kind === 'VERCEL'
    ? b.kind === 'VERCEL' && a.project_id === b.project_id
    : b.kind === 'SELF_HOSTED' && a.instance_id === b.instance_id;
}
function observedTarget(env: Record<string, string>): DeploymentTarget | null {
  if (env.VERCEL === '1' || env.VERCEL_ENV !== undefined) {
    return env.VERCEL_PROJECT_ID && env.VERCEL_ENV
      ? {
          kind: 'VERCEL',
          project_id: env.VERCEL_PROJECT_ID,
          environment: env.VERCEL_ENV,
        }
      : null;
  }
  const instance = env.BRIGHTPATH_SELF_HOSTED_INSTANCE_ID;
  const environment = env.BRIGHTPATH_RELEASE_ENVIRONMENT;
  return instance && environment
    ? { kind: 'SELF_HOSTED', instance_id: instance, environment }
    : null;
}
function paragraphAllowsBoot(
  p: BootPolicy,
  marker: string | undefined,
  env: Record<string, string>,
): boolean {
  const names = [
    ...p.keys.map((k) => k.key_id),
    p.key_registry_root,
    p.recovery_root,
  ];
  const any =
    names.some(startsPractice) ||
    p.deployment_targets.some((t) => startsPractice(t.environment));
  const all =
    names.every(startsPractice) &&
    p.deployment_targets.every(
      (t) => t.kind === 'SELF_HOSTED' && startsPractice(t.environment),
    );
  const hosted = env.VERCEL === '1' || env.VERCEL_ENV !== undefined;
  const observed = observedTarget(env);
  const observedPractice =
    observed !== null &&
    observed.kind === 'SELF_HOSTED' &&
    startsPractice(observed.environment);
  if (!any) return marker === undefined;
  return (
    all && marker === PRACTICE_STACK_MARKER_VALUE && observedPractice && !hosted
  );
}

const probe = { observe: () => testObservation() };

function inspect(
  bytes: string,
  env: Record<string, string>,
  mode: 'old' | 'new',
): { findings: readonly string[]; reached: boolean } {
  jest.mocked(readFileSync).mockReturnValue(bytes);
  const guard = jest.mocked(practiceStackFindings);
  guard.mockClear();
  guard.mockImplementation(
    mode === 'old' ? () => [] : realPracticeStackFindings,
  );
  const { findings } = inspectProductionBoot(env, probe);
  return { findings, reached: guard.mock.calls.length > 0 };
}

interface Case {
  policy: string;
  marker: string;
  observed: string;
  bytes: string;
  env: Record<string, string>;
  p: BootPolicy;
}

function cases(): Case[] {
  const all: Case[] = [];
  for (const [policyName, p] of Object.entries(POLICIES)) {
    const bytes = JSON.stringify(p);
    for (const [markerName, marker] of Object.entries(MARKERS))
      for (const [observedName, observed] of Object.entries(OBSERVED)) {
        const env: Record<string, string> = {
          NODE_ENV: 'production',
          BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: '/protected/boot-policy.json',
          BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: sha256Digest(bytes),
          ...observed,
        };
        if (marker !== undefined) env[PRACTICE_STACK_MARKER] = marker;
        all.push({
          policy: policyName,
          marker: markerName,
          observed: observedName,
          bytes,
          env,
          p,
        });
      }
  }
  return all;
}

const label = (c: Case) => `${c.policy} / marker=${c.marker} / ${c.observed}`;

describe('practice-stack guard: full (policy, marker, observed target) matrix through the real loader', () => {
  const matrix = cases();
  afterEach(() => jest.clearAllMocks());

  it('covers every combination', () => {
    expect(matrix).toHaveLength(
      Object.keys(POLICIES).length *
        Object.keys(MARKERS).length *
        Object.keys(OBSERVED).length,
    );
  });

  it('refusals only: every new result is the old result or a PRACTICE_* refusal of an input the old loader verified', () => {
    const violations: string[] = [];
    for (const c of matrix) {
      const before = inspect(c.bytes, c.env, 'old');
      const after = inspect(c.bytes, c.env, 'new');
      const same =
        JSON.stringify(after.findings) === JSON.stringify(before.findings);
      const practiceRefusal =
        before.reached &&
        after.findings.length > 0 &&
        after.findings.every((f) => f.startsWith('PRACTICE_'));
      if (!same && !practiceRefusal)
        violations.push(
          `${label(c)}: ${before.findings.join(',')} -> ${after.findings.join(',')}`,
        );
    }
    expect(violations).toEqual([]);
  });

  it('past verification, the loader lets a policy through exactly when the practice-stack paragraph allows it', () => {
    const violations: string[] = [];
    let verified = 0;
    let boots = 0;
    for (const c of matrix) {
      const after = inspect(c.bytes, c.env, 'new');
      if (!after.reached) {
        // Refused before the guard: the target must not be bound or the
        // policy must not be well formed; either way nothing boots.
        const observed = observedTarget(c.env);
        const bound =
          observed !== null &&
          c.p.deployment_targets.some((t) => sameTarget(t, observed));
        const identifiers =
          c.policy.startsWith('lookalikeConfusable') ||
          c.policy.startsWith('lookalikeWhitespace');
        if (bound && !identifiers)
          violations.push(`${label(c)}: refused before the guard while bound`);
        continue;
      }
      verified += 1;
      const passed = !after.findings.some((f) => f.startsWith('PRACTICE_'));
      if (passed) boots += 1;
      const allowed = paragraphAllowsBoot(c.p, MARKERS[c.marker], c.env);
      if (passed !== allowed)
        violations.push(
          `${label(c)}: passed=${passed} allowed=${allowed} (${after.findings.join(',')})`,
        );
    }
    expect(violations).toEqual([]);
    // The matrix is not vacuous: it reaches the guard and some cells boot.
    expect(verified).toBeGreaterThan(20);
    expect(boots).toBeGreaterThan(0);
  });

  it('the only cells that boot a practice policy are fully practice, exactly marked, self-hosted practice, unhosted', () => {
    const booted: string[] = [];
    for (const c of matrix) {
      if (c.policy === 'real' || c.policy.startsWith('lookalike')) continue;
      const after = inspect(c.bytes, c.env, 'new');
      if (
        after.reached &&
        !after.findings.some((f) => f.startsWith('PRACTICE_'))
      )
        booted.push(label(c));
    }
    expect(booted).toEqual(['practice / marker=right / practiceSelfHosted']);
  });

  it('a real policy passes the guard only with no marker at all, and look-alike names are real material', () => {
    const passedReal: string[] = [];
    for (const c of matrix) {
      if (c.policy !== 'real' && !c.policy.startsWith('lookalike')) continue;
      const after = inspect(c.bytes, c.env, 'new');
      if (
        after.reached &&
        !after.findings.some((f) => f.startsWith('PRACTICE_'))
      )
        passedReal.push(label(c));
    }
    expect(passedReal.sort()).toEqual(
      [
        'lookalikeCapital / marker=absent / lookalikeSelfHosted',
        'lookalikeNoHyphen / marker=absent / realSelfHosted',
        'lookalikeUnderscore / marker=absent / realSelfHosted',
        'real / marker=absent / realSelfHosted',
      ].sort(),
    );
  });

  it('a marked stack refuses a look-alike practice policy as non-practice', () => {
    const c = matrix.find(
      (m) =>
        m.policy === 'lookalikeCapital' &&
        m.marker === 'right' &&
        m.observed === 'lookalikeSelfHosted',
    );
    expect(c).toBeDefined();
    if (!c) return;
    expect(inspect(c.bytes, c.env, 'new').findings).toEqual([
      'PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET',
      'PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY',
    ]);
  });

  it('confusable and whitespace key ids are refused by policy verification before the guard', () => {
    for (const name of ['lookalikeConfusable', 'lookalikeWhitespace']) {
      const c = matrix.find(
        (m) =>
          m.policy === name &&
          m.marker === 'right' &&
          m.observed === 'practiceSelfHosted',
      );
      expect(c).toBeDefined();
      if (!c) continue;
      const after = inspect(c.bytes, c.env, 'new');
      expect(after.reached).toBe(false);
      expect(after.findings).toContain('KEY_ID_INVALID_OR_DUPLICATE:0');
    }
  });
});
