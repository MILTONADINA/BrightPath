/** SEC-109 / INV-AUTHZ-156: v3 must validate its own exact operation list,
 * before projecting to v2 (which otherwise erases every list alteration). */
import {
  verifyBootPolicyV3,
  CONTROL_PLANE_V3_OPERATIONS,
} from './boot-policy-v3.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import {
  scheduledObservation,
  scheduledPolicy,
} from './testing/scheduled-admission.spec-helper';

function verify(policy: unknown, observed = scheduledObservation()) {
  const bytes = JSON.stringify(policy);
  return verifyBootPolicyV3(bytes, sha256Digest(bytes), observed);
}

it('returns the original anchored v3 policy, not the v2 projection', () => {
  const policy = scheduledPolicy();
  const bytes = JSON.stringify(policy);
  expect(verify(policy)).toEqual({
    ok: true,
    policy,
    policy_digest: sha256Digest(bytes),
  });
});

it.each([
  ['OMITTED', CONTROL_PLANE_V3_OPERATIONS.slice(0, -1)],
  [
    'ADDED',
    [...CONTROL_PLANE_V3_OPERATIONS, 'control-plane:scheduler.unapproved'],
  ],
  ['REORDERED', [...CONTROL_PLANE_V3_OPERATIONS].reverse()],
])(
  'rejects an %s v3 operation list before v2 projection',
  (_label, operations) => {
    expect(
      verify({ ...scheduledPolicy(), control_plane_operations: operations }),
    ).toEqual({
      ok: false,
      findings: ['CONTROL_PLANE_LIST_NOT_EXACT'],
    });
  },
);

it('refuses a non-array operation list', () => {
  expect(
    verify({ ...scheduledPolicy(), control_plane_operations: null }),
  ).toEqual({
    ok: false,
    findings: ['CONTROL_PLANE_LIST_NOT_EXACT'],
  });
});

it.each(['bytes', 'anchor', 'observation'])('refuses missing %s', (missing) => {
  const bytes = JSON.stringify(scheduledPolicy());
  expect(
    verifyBootPolicyV3(
      missing === 'bytes' ? null : bytes,
      missing === 'anchor' ? null : sha256Digest(bytes),
      missing === 'observation' ? null : scheduledObservation(),
    ),
  ).toEqual({ ok: false, findings: ['BOOT_POLICY_NOT_INSTALLED'] });
});

it('refuses an anchor for different bytes before parsing', () => {
  expect(
    verifyBootPolicyV3('{', sha256Digest('other'), scheduledObservation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_ANCHOR_MISMATCH'],
  });
});

it('refuses duplicate keys even when anchored', () => {
  const bytes = JSON.stringify(scheduledPolicy()).replace(
    '"schema":',
    '"schema":"other","schema":',
  );
  expect(
    verifyBootPolicyV3(bytes, sha256Digest(bytes), scheduledObservation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_DUPLICATE_KEY'],
  });
});

it('refuses anchored malformed JSON', () => {
  expect(
    verifyBootPolicyV3('{', sha256Digest('{'), scheduledObservation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_UNPARSEABLE'],
  });
});

it.each([null, [], { schema: 'brightpath.release-boot-policy.v2' }])(
  'refuses unknown schema %j',
  (policy) => {
    expect(verify(policy)).toEqual({ ok: false, findings: ['SCHEMA_UNKNOWN'] });
  },
);

it('retains the v2 runtime pin refusal rather than admitting a valid-looking list', () => {
  expect(verify({ ...scheduledPolicy(), runtime: {} })).toEqual({
    ok: false,
    findings: ['BOOT_RUNTIME_PINS_INVALID'],
  });
});

it.each(SCHEDULED_CONTROL_PLANE_JOBS)(
  'requires the independently observed $name route',
  (job) => {
    const observation = scheduledObservation();
    const ids = new Set(observation.catalogue_ids);
    ids.delete(`backend:GET ${job.path}`);
    expect(
      verify(scheduledPolicy(), { ...observation, catalogue_ids: ids }),
    ).toEqual({
      ok: false,
      findings: [`CONTROL_PLANE_NOT_CATALOGUED:backend:GET ${job.path}`],
    });
  },
);
