/** INV-SEC-267: v4 validates its exact list before projecting to unchanged v3. */
import {
  verifyBootPolicyV4,
  CONTROL_PLANE_V4_OPERATIONS,
} from './boot-policy-v4.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  CONTROL_PLANE_V3_OPERATIONS,
  CONTROL_PLANE_V3_PREREQUISITE_BINDINGS,
} from './boot-policy-v3.helper';
import {
  COHORT_CHANGE_OPERATION,
  CONTROL_PLANE_V4_PREREQUISITE_BINDINGS,
} from './boot-policy-v4.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import {
  scheduledObservation,
  scheduledPolicy,
} from './testing/scheduled-admission.spec-helper';

function cohortPolicy() {
  return {
    ...scheduledPolicy(),
    schema: 'brightpath.release-boot-policy.v4',
    control_plane_operations: [...CONTROL_PLANE_V4_OPERATIONS],
  };
}
function cohortObservation() {
  const observation = scheduledObservation();
  return {
    ...observation,
    catalogue_ids: new Set([
      ...observation.catalogue_ids,
      'backend:POST /api/v1/release-authority/cohorts/changes',
    ]),
  };
}

function verify(policy: unknown, observed = cohortObservation()) {
  const bytes = JSON.stringify(policy);
  return verifyBootPolicyV4(bytes, sha256Digest(bytes), observed);
}

it('returns the original anchored v4 policy, not the v3 projection', () => {
  const policy = cohortPolicy();
  const bytes = JSON.stringify(policy);
  expect(verify(policy)).toEqual({
    ok: true,
    policy,
    policy_digest: sha256Digest(bytes),
  });
});

it.each([
  ['OMITTED', CONTROL_PLANE_V4_OPERATIONS.slice(0, -1)],
  [
    'ADDED',
    [...CONTROL_PLANE_V4_OPERATIONS, 'control-plane:scheduler.unapproved'],
  ],
  ['REORDERED', [...CONTROL_PLANE_V4_OPERATIONS].reverse()],
])(
  'rejects an %s v4 operation list before v3 projection',
  (_label, operations) => {
    expect(
      verify({ ...cohortPolicy(), control_plane_operations: operations }),
    ).toEqual({
      ok: false,
      findings: ['CONTROL_PLANE_LIST_NOT_EXACT'],
    });
  },
);

it('refuses a non-array operation list', () => {
  expect(verify({ ...cohortPolicy(), control_plane_operations: null })).toEqual(
    {
      ok: false,
      findings: ['CONTROL_PLANE_LIST_NOT_EXACT'],
    },
  );
});

it.each(['bytes', 'anchor', 'observation'])('refuses missing %s', (missing) => {
  const bytes = JSON.stringify(cohortPolicy());
  expect(
    verifyBootPolicyV4(
      missing === 'bytes' ? null : bytes,
      missing === 'anchor' ? null : sha256Digest(bytes),
      missing === 'observation' ? null : cohortObservation(),
    ),
  ).toEqual({ ok: false, findings: ['BOOT_POLICY_NOT_INSTALLED'] });
});

it('refuses an anchor for different bytes before parsing', () => {
  expect(
    verifyBootPolicyV4('{', sha256Digest('other'), cohortObservation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_ANCHOR_MISMATCH'],
  });
});

it('refuses duplicate keys even when anchored', () => {
  const bytes = JSON.stringify(cohortPolicy()).replace(
    '"schema":',
    '"schema":"other","schema":',
  );
  expect(
    verifyBootPolicyV4(bytes, sha256Digest(bytes), cohortObservation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_DUPLICATE_KEY'],
  });
});

it('refuses anchored malformed JSON', () => {
  expect(
    verifyBootPolicyV4('{', sha256Digest('{'), cohortObservation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_UNPARSEABLE'],
  });
});

it.each([null, [], { schema: 'brightpath.release-boot-policy.v3' }])(
  'refuses unknown schema %j',
  (policy) => {
    expect(verify(policy)).toEqual({ ok: false, findings: ['SCHEMA_UNKNOWN'] });
  },
);

it('retains the v2 runtime pin refusal rather than admitting a valid-looking list', () => {
  expect(verify({ ...cohortPolicy(), runtime: {} })).toEqual({
    ok: false,
    findings: ['BOOT_RUNTIME_PINS_INVALID'],
  });
});

it.each(SCHEDULED_CONTROL_PLANE_JOBS)(
  'requires the independently observed $name route',
  (job) => {
    const observation = cohortObservation();
    const ids = new Set(observation.catalogue_ids);
    ids.delete(`backend:GET ${job.path}`);
    expect(
      verify(cohortPolicy(), { ...observation, catalogue_ids: ids }),
    ).toEqual({
      ok: false,
      findings: [`CONTROL_PLANE_NOT_CATALOGUED:backend:GET ${job.path}`],
    });
  },
);
it('requires the independently catalogued cohort route', () => {
  expect(verify(cohortPolicy(), scheduledObservation())).toEqual({
    ok: false,
    findings: [
      'CONTROL_PLANE_NOT_CATALOGUED:backend:POST /api/v1/release-authority/cohorts/changes',
    ],
  });
});
it('adds exactly the final cohort operation and the cohort/invitation prerequisite rows to v3', () => {
  expect(CONTROL_PLANE_V4_OPERATIONS).toEqual([
    ...CONTROL_PLANE_V3_OPERATIONS,
    COHORT_CHANGE_OPERATION,
  ]);
  expect(CONTROL_PLANE_V4_PREREQUISITE_BINDINGS).toEqual({
    ...CONTROL_PLANE_V3_PREREQUISITE_BINDINGS,
    [COHORT_CHANGE_OPERATION]: [
      'PLATFORM_RELEASE_CONTROL',
      'LIVE_RELEASE_OWNER',
    ],
    'identity.platform_administrator.invitation_issue': [
      'PLATFORM_ROLE_GRANT',
      'FIRST_SCHOOL_AND_PROVISION_GRANT',
    ],
  });
});
