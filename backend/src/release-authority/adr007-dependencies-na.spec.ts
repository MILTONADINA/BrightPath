import {
  admitProfileManifest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_TARGET,
  signEnvelope,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
} from './testing/release-authority.fixtures';

const signer = testSigner('disposable-human');
const [read, write, child] = TEST_OPS;
function context(): AdmissionContext {
  return {
    policy: testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    profile_contract: testProfileContract(),
    now: new Date('2026-06-01T00:00:00Z'),
  };
}
function admit(override: object = {}, ctx = context()) {
  const digest = testProfileContract().artifact_manifest_digest;
  return admitProfileManifest(
    signEnvelope({ ...testProfileBody(digest), ...override }, [signer]),
    ctx,
    new Set([digest]),
    null,
  );
}
function findings(override: object = {}, ctx = context()) {
  const result = admit(override, ctx);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('Unsafe catalogue or N/A admitted');
  return result.findings;
}

it('RELEASE-AUTH-AC-001 admits the exact trusted dependency closure', () => {
  expect(admit().ok).toBe(true);
});

it('RELEASE-AUTH-AC-001 refuses an erased catalogue dependency with its target disabled', () => {
  const body = testProfileBody(testProfileContract().artifact_manifest_digest);
  expect(
    findings({
      enabled_operations: [write],
      dependencies: {},
      credential_channels: { [write]: ['BFF_SESSION'] },
      evidence_bindings: body.evidence_bindings.filter(
        (b) => b.catalogue_operation_id === write,
      ),
    }),
  ).toContain(`CATALOGUE_DEPENDENCY_NOT_ADMITTED:${write}->${read}`);
});

it.each([{}, { [write]: [] }, { [write]: [read, read] }])(
  'RELEASE-AUTH-AC-001 refuses candidate dependency erasure or duplication %j',
  (dependencies) => {
    expect(findings({ dependencies })).toContain(
      `CATALOGUE_DEPENDENCIES_MISMATCH:${write}`,
    );
  },
);

it('RELEASE-AUTH-AC-001 refuses a missing transitive catalogue dependency', () => {
  const ctx = context();
  if (!ctx.profile_contract) throw new Error('Fixture contract missing');
  ctx.profile_contract.operation_dependencies = {
    ...ctx.profile_contract.operation_dependencies,
    [read]: [child],
  };
  expect(findings({}, ctx)).toContain(
    `CATALOGUE_DEPENDENCY_NOT_ADMITTED:${read}->${child}`,
  );
});

it('RELEASE-AUTH-AC-002 refuses an absent trusted dependency projection', () => {
  const ctx = context();
  ctx.profile_contract = Object.assign(testProfileContract(), {
    operation_dependencies: undefined,
  });
  expect(findings({}, ctx)).toContain('CATALOGUE_DEPENDENCIES_MISSING');
});

it.each([
  ['missing row', {}, `CATALOGUE_DEPENDENCIES_MISSING:${read}`],
  ['malformed row', { [read]: null }, `CATALOGUE_DEPENDENCIES_INVALID:${read}`],
  [
    'unknown target',
    { [read]: ['unknown-operation'] },
    `CATALOGUE_DEPENDENCIES_INVALID:${read}`,
  ],
  [
    'duplicate target',
    { [write]: [read, read] },
    `CATALOGUE_DEPENDENCIES_INVALID:${write}`,
  ],
  ['cycle', { [read]: [write] }, `CATALOGUE_DEPENDENCY_CYCLE:${read}`],
  ['unknown owner', { unknown: [] }, 'CATALOGUE_DEPENDENCIES_INVALID:unknown'],
])(
  'RELEASE-AUTH-AC-001 refuses trusted catalogue %s',
  (_name, override, reason) => {
    const ctx = context();
    const contract = testProfileContract();
    ctx.profile_contract = Object.assign(contract, {
      operation_dependencies:
        _name === 'missing row'
          ? {}
          : { ...contract.operation_dependencies, ...override },
    });
    expect(findings({}, ctx)).toContain(reason);
  },
);

it.each([
  { disposition: 'N/A' },
  { disposition: 'NOT_APPLICABLE' },
  {
    disposition: 'N/A',
    rule_id: 'self-approved',
    approval_digest: sha256Digest('approval'),
  },
  { evidence_digest: 'N/A' },
])(
  'RELEASE-AUTH-AC-012 refuses an N/A criterion without an approved rule %j',
  (override) => {
    const body = testProfileBody(
      testProfileContract().artifact_manifest_digest,
    );
    expect(
      findings({
        evidence_bindings: [
          { ...body.evidence_bindings[0], ...override },
          ...body.evidence_bindings.slice(1),
        ],
      }),
    ).toContain('NA_RULE_NOT_APPROVED');
  },
);

it('RELEASE-AUTH-AC-012 refuses silently dropping a criterion instead of evidence', () => {
  expect(
    findings({ evidence_bindings: [testProfileContract().bindings[1]] }),
  ).toContain(`REQUIREMENT_EVIDENCE_MISSING:${read}`);
});
