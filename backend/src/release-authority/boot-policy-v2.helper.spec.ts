/** ADR-007 Amendment 4 points 6–8 / INV-AUTHZ-110: a closed new schema, not activation. */
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_PREREQUISITE_BINDINGS,
  CONTROL_PLANE_PREREQUISITE_ROUTES,
  CONTROL_PLANE_V2_OPERATIONS,
  CONTROL_PLANE_V2_ROUTES,
  bootRuntimePins,
  verifyBootPolicyV2,
} from './boot-policy-v2.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import type { BootObservation } from './boot-policy-verifier.helper';
import type { BootPolicy } from './release-authority.types';

const signer = testSigner('practice-v2-contract');
const runtime = {
  profile_contract_digest: sha256Digest('reviewed control profile contract'),
  bootstrap_baseline_digest: sha256Digest('one bootstrap baseline body'),
  bootstrap_contract_digest: sha256Digest('reviewed bootstrap contract'),
};
const v1 = () =>
  testPolicy([
    {
      signer,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]);
const v2 = (): BootPolicy => ({
  ...v1(),
  schema: BOOT_POLICY_V2_SCHEMA,
  control_plane_operations: [...CONTROL_PLANE_V2_OPERATIONS],
  runtime: { ...runtime },
});
const observation = (): BootObservation =>
  testObservation({
    catalogue_ids: new Set([
      ...testObservation().catalogue_ids,
      ...[...CONTROL_PLANE_V2_ROUTES, ...CONTROL_PLANE_PREREQUISITE_ROUTES].map(
        ([method, path]) => `backend:${method} ${path}`,
      ),
    ]),
  });
function verify(policy: object | null, observed = observation()) {
  const bytes = JSON.stringify(policy);
  return verifyBootPolicyV2(bytes, sha256Digest(bytes), observed);
}

it('verifies the anchored v2 document and returns its ORIGINAL policy/digest', () => {
  const policy = v2();
  const bytes = JSON.stringify(policy);
  expect(verify(policy)).toEqual({
    ok: true,
    policy,
    policy_digest: sha256Digest(bytes),
  });
  expect(bootRuntimePins(policy)).toEqual(runtime);
});

it('does not reinterpret v1, and v1 still refuses v2', () => {
  const old = JSON.stringify(v1());
  expect(verifyBootPolicy(old, sha256Digest(old), testObservation()).ok).toBe(
    true,
  );
  expect(verifyBootPolicyV2(old, sha256Digest(old), observation())).toEqual({
    ok: false,
    findings: ['SCHEMA_UNKNOWN'],
  });
  const bytes = JSON.stringify(v2());
  expect(verifyBootPolicy(bytes, sha256Digest(bytes), observation()).ok).toBe(
    false,
  );
  expect(bootRuntimePins(v1())).toBeNull();
});

it('refuses a substituted external anchor before parsing any policy', () => {
  expect(
    verifyBootPolicyV2('{', sha256Digest('different bytes'), observation()),
  ).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_ANCHOR_MISMATCH'],
  });
});

it.each(['bytes', 'anchor', 'observation'])('refuses absent %s', (missing) => {
  const bytes = JSON.stringify(v2());
  expect(
    verifyBootPolicyV2(
      missing === 'bytes' ? null : bytes,
      missing === 'anchor' ? null : sha256Digest(bytes),
      missing === 'observation' ? null : observation(),
    ),
  ).toEqual({ ok: false, findings: ['BOOT_POLICY_NOT_INSTALLED'] });
});

it('refuses malformed JSON, duplicate keys and an unknown top-level field', () => {
  expect(verifyBootPolicyV2('{', sha256Digest('{'), observation())).toEqual({
    ok: false,
    findings: ['BOOT_POLICY_UNPARSEABLE'],
  });
  const bytes = JSON.stringify(v2()).replace(
    '"schema":',
    '"schema":"other","schema":',
  );
  expect(verifyBootPolicyV2(bytes, sha256Digest(bytes), observation())).toEqual(
    {
      ok: false,
      findings: ['BOOT_POLICY_DUPLICATE_KEY'],
    },
  );
  expect(verify({ ...v2(), bypass: true }).ok).toBe(false);
  expect(verify(null)).toEqual({ ok: false, findings: ['SCHEMA_UNKNOWN'] });
});

it.each(Object.keys(runtime))(
  'requires the exact well-formed %s runtime pin',
  (name) => {
    const pins: Record<string, string> = { ...runtime };
    delete pins[name];
    expect(verify({ ...v2(), runtime: pins })).toEqual({
      ok: false,
      findings: ['BOOT_RUNTIME_PINS_INVALID'],
    });
    pins[name] = 'sha256:NOT-A-DIGEST';
    expect(verify({ ...v2(), runtime: pins })).toEqual({
      ok: false,
      findings: ['BOOT_RUNTIME_PINS_INVALID'],
    });
  },
);

it.each([null, {}, { ...runtime, bypass: true }])(
  'refuses an invalid runtime shape %j',
  (pins) => {
    expect(verify({ ...v2(), runtime: pins })).toEqual({
      ok: false,
      findings: ['BOOT_RUNTIME_PINS_INVALID'],
    });
  },
);

it('refuses any added, removed, reordered or duplicate control-plane operation', () => {
  const list = [...CONTROL_PLANE_V2_OPERATIONS];
  for (const operations of [
    [...list, 'control-plane:unapproved'],
    list.slice(1),
    [...list].reverse(),
    [list[0], ...list.slice(0, -1)],
  ])
    expect(verify({ ...v2(), control_plane_operations: operations })).toEqual({
      ok: false,
      findings: ['CONTROL_PLANE_LIST_NOT_EXACT'],
    });
});

it.each(
  [...CONTROL_PLANE_V2_ROUTES, ...CONTROL_PLANE_PREREQUISITE_ROUTES].map(
    ([method, path]) => [method, path] as const,
  ),
)('requires the independently observed %s %s route', (method, path) => {
  const observed = observation();
  const ids = new Set(observed.catalogue_ids);
  ids.delete(`backend:${method} ${path}`);
  expect(verify(v2(), { ...observed, catalogue_ids: ids })).toEqual({
    ok: false,
    findings: [`CONTROL_PLANE_NOT_CATALOGUED:backend:${method} ${path}`],
  });
});

it('retains shared key, clock, verifier, schema and TCB checks', () => {
  expect(verify({ ...v2(), keys: [] }).ok).toBe(false);
  expect(verify(v2(), { ...observation(), clock_skew_ms: 6000 }).ok).toBe(
    false,
  );
  expect(
    verify(v2(), { ...observation(), verifier_digest: sha256Digest('other') })
      .ok,
  ).toBe(false);
  expect(verify(v2(), { ...observation(), tcb_digests: {} }).ok).toBe(false);
  expect(
    verify({
      ...v2(),
      manifest_schema_digests: {
        artifact: sha256Digest('other'),
        profile: sha256Digest('other'),
      },
    }).ok,
  ).toBe(false);
});

it('requires exactly one bound deployment target', () => {
  expect(
    verify({
      ...v2(),
      deployment_targets: [
        ...v2().deployment_targets,
        ...v2().deployment_targets,
      ],
    }),
  ).toEqual({
    ok: false,
    findings: ['BOOT_TARGET_NOT_EXACT'],
  });
  expect(verify(v2(), { ...observation(), target: null }).ok).toBe(false);
});

it('the operation-to-purpose table is closed over exactly the six served operations', () => {
  expect(Object.keys(CONTROL_PLANE_PREREQUISITE_BINDINGS)).toEqual(
    CONTROL_PLANE_V2_ROUTES.map(([, , op]) => `control-plane:${op}`),
  );
  expect(
    Object.values(CONTROL_PLANE_PREREQUISITE_BINDINGS).filter(
      ([purpose, condition]) =>
        purpose === 'PLATFORM_RELEASE_CONTROL' &&
        condition === 'LIVE_RELEASE_OWNER',
    ),
  ).toHaveLength(5);
  expect(
    CONTROL_PLANE_PREREQUISITE_BINDINGS[
      'control-plane:platform.tenant.provision'
    ],
  ).toEqual(['PLATFORM_TENANT_LIFECYCLE', 'FIRST_SCHOOL_AND_PROVISION_GRANT']);
});
