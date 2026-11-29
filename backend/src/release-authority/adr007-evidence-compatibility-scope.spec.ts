import {
  admitProfileManifest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type {
  ProfileAdmissionContract,
  TaggedProfileScope,
} from './release-authority.types';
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
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const signer = testSigner('disposable-owner');
function context(
  contract: ProfileAdmissionContract = testProfileContract(),
): AdmissionContext {
  return {
    policy: testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    profile_contract: contract,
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
function findings(override: object = {}, ctx = context()): string[] {
  const verdict = admit(override, ctx);
  expect(verdict.ok).toBe(false);
  if (verdict.ok) throw new Error('Invalid evidence admitted');
  return verdict.findings;
}

it('RELEASE-AUTH-AC-011 admits reviewed requirement evidence and measured compatibility', () => {
  const verdict = admit();
  expect(verdict.ok).toBe(true);
  if (!verdict.ok) throw new Error(verdict.findings.join(','));
  expect(verdict.receipt.checks).toEqual(
    expect.arrayContaining(['EVIDENCE', 'COMPATIBILITY', 'TAGGED_SCOPE']),
  );
});

it('RELEASE-AUTH-AC-011 refuses absent independent admission evidence', () => {
  const ctx = context();
  delete ctx.profile_contract;
  expect(findings({}, ctx)).toContain('PROFILE_ADMISSION_CONTRACT_MISSING');
});

it.each([
  [
    'empty requirement bindings',
    { evidence_bindings: [] },
    'REQUIREMENT_EVIDENCE_INVALID',
  ],
  [
    'malformed binding',
    { evidence_bindings: [null] },
    'REQUIREMENT_EVIDENCE_INVALID',
  ],
  [
    'missing atomic acceptance',
    {
      evidence_bindings: [
        { ...testProfileContract().bindings[0], acceptance_id: '' },
      ],
    },
    'REQUIREMENT_EVIDENCE_INVALID',
  ],
  [
    'missing enabled operation evidence',
    { evidence_bindings: [testProfileContract().bindings[0]] },
    `REQUIREMENT_EVIDENCE_MISSING:${TEST_OPS[1]}`,
  ],
  [
    'substituted acceptance',
    {
      evidence_bindings: testProfileContract().bindings.map((b) => ({
        ...b,
        acceptance_id: 'OTHER-AC-001',
      })),
    },
    'REQUIREMENT_EVIDENCE_UNRECOGNIZED',
  ],
  [
    'substituted requirement',
    {
      evidence_bindings: testProfileContract().bindings.map((b) => ({
        ...b,
        requirement_id: 'BP-OTHER-001',
      })),
    },
    'REQUIREMENT_EVIDENCE_UNRECOGNIZED',
  ],
  [
    'duplicate binding',
    {
      evidence_bindings: [
        ...testProfileContract().bindings,
        testProfileContract().bindings[0],
      ],
    },
    'REQUIREMENT_EVIDENCE_DUPLICATE',
  ],
  [
    'empty digest list',
    { evidence_digests: [] },
    'EVIDENCE_BINDING_DIGESTS_MISMATCH',
  ],
  [
    'unbound extra evidence',
    { evidence_digests: [sha256Digest('evidence'), sha256Digest('unrelated')] },
    'EVIDENCE_BINDING_DIGESTS_MISMATCH',
  ],
  ['null compatibility', { compatibility: null }, 'COMPATIBILITY_INVALID'],
  [
    'unknown compatibility field',
    { compatibility: { ...testProfileContract().compatibility, na: true } },
    'COMPATIBILITY_INVALID',
  ],
  [
    'missing database version',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        versions: { api: ['1'] },
      },
    },
    'COMPATIBILITY_INVALID',
  ],
  [
    'empty native version',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        versions: {
          ...testProfileContract().compatibility.versions,
          native: [],
        },
      },
    },
    'COMPATIBILITY_INVALID',
  ],
  [
    'incompatible API',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        versions: {
          ...testProfileContract().compatibility.versions,
          api: ['2'],
        },
      },
    },
    'COMPATIBILITY_MISMATCH',
  ],
  [
    'unmeasured coexistence',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        coexistence_evidence_digest: sha256Digest('unobserved'),
      },
    },
    `EVIDENCE_UNRECOGNIZED:${sha256Digest('unobserved')}`,
  ],
  [
    'expired compatibility',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        effective_to: '2026-05-01T00:00:00Z',
      },
    },
    'COMPATIBILITY_WINDOW_INVALID',
  ],
  [
    'short coexistence window',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        effective_to: '2026-07-01T00:00:00Z',
      },
    },
    'COMPATIBILITY_WINDOW_INVALID',
  ],
  [
    'inverted coexistence window',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        effective_from: '2028-01-01T00:00:00Z',
      },
    },
    'COMPATIBILITY_WINDOW_INVALID',
  ],
  [
    'unparseable coexistence window',
    {
      compatibility: {
        ...testProfileContract().compatibility,
        effective_from: 'invalid',
      },
    },
    'COMPATIBILITY_WINDOW_INVALID',
  ],
])('RELEASE-AUTH-AC-011 refuses %s', (_name, override, reason) => {
  expect(findings(override)).toContain(reason);
});

it.each(['artifact_manifest_digest', 'catalogue_digest'] as const)(
  'RELEASE-AUTH-AC-011 refuses trusted evidence bound to another %s',
  (key) => {
    const contract = testProfileContract();
    contract[key] = sha256Digest('other');
    expect(findings({}, context(contract))).toContain(
      'PROFILE_CONTRACT_BINDING_MISMATCH',
    );
  },
);

it.each([
  {
    effective_from: '2026-01-01T00:00:00Z',
    effective_to: '2026-05-31T00:00:00Z',
  },
  {
    effective_from: '2026-01-01T00:00:00Z',
    effective_to: '2026-07-01T00:00:00Z',
  },
  {
    effective_from: '2026-07-01T00:00:00Z',
    effective_to: '2027-01-01T00:00:00Z',
  },
  { effective_from: 'invalid', effective_to: '2027-01-01T00:00:00Z' },
])(
  'RELEASE-AUTH-AC-011 refuses stale or insufficient evidence interval %j',
  (interval) => {
    const contract = testProfileContract();
    contract.evidence = { [sha256Digest('evidence')]: interval };
    expect(findings({}, context(contract))).toContain(
      `EVIDENCE_STALE:${sha256Digest('evidence')}`,
    );
  },
);

it('RELEASE-AUTH-AC-011 refuses evidence absent from the independent registry', () => {
  const contract = testProfileContract();
  contract.evidence = {};
  expect(findings({}, context(contract))).toContain(
    `EVIDENCE_UNRECOGNIZED:${sha256Digest('evidence')}`,
  );
});

it('RELEASE-AUTH-AC-011 refuses an operation without trusted atomic requirements', () => {
  const contract = testProfileContract();
  contract.bindings = [];
  expect(findings({}, context(contract))).toContain(
    `REQUIREMENT_EVIDENCE_MISSING:${TEST_OPS[0]}`,
  );
});

it.each([
  [null, 'TAGGED_SCOPE_INVALID'],
  [{ kind: 'GLOBAL' }, 'TAGGED_SCOPE_INVALID'],
  [{ kind: 'TENANT', tenant_id: null }, 'TAGGED_SCOPE_INVALID'],
  [{ kind: 'SCHOOL', tenant_id: 'tenant-1' }, 'TAGGED_SCOPE_INVALID'],
  [
    { kind: 'PUBLICATION', publication_id: 'host', tenant_id: 'tenant-1' },
    'TAGGED_SCOPE_INVALID',
  ],
  [{ kind: 'TENANT', tenant_id: 'tenant-2' }, 'TAGGED_SCOPE_MISMATCH'],
  [
    { kind: 'SCHOOL', tenant_id: 'tenant-1', leaf_school_id: 'school-1' },
    'TAGGED_SCOPE_MISMATCH',
  ],
])(
  'RELEASE-AUTH-AC-004 refuses invalid or substituted tagged scope %j',
  (scope, reason) => {
    expect(findings({ scope })).toContain(reason);
  },
);

it('RELEASE-AUTH-AC-004 refuses operation scope different from the trusted catalogue', () => {
  const contract = testProfileContract();
  contract.operation_scope_kinds = { [TEST_OPS[0]]: 'PUBLICATION' };
  expect(findings({}, context(contract))).toContain(
    `OPERATION_SCOPE_MISMATCH:${TEST_OPS[0]}`,
  );
});

it.each([
  [null, 'SURFACE_CHANNEL_INVALID'],
  [
    { surface: 'UNKNOWN', channel: 'web-production' },
    'SURFACE_CHANNEL_INVALID',
  ],
  [
    { surface: { toString: 'not-callable' }, channel: 'web-production' },
    'SURFACE_CHANNEL_INVALID',
  ],
  [{ surface: 'PORTAL', channel: null }, 'SURFACE_CHANNEL_INVALID'],
  [{ surface: 'PORTAL', channel: 'other' }, 'SURFACE_CHANNEL_MISMATCH'],
  [
    { surface: 'NATIVE', channel: 'web-production' },
    'SURFACE_CHANNEL_MISMATCH',
  ],
])(
  'RELEASE-AUTH-AC-004 refuses wrong surface or channel %j',
  (surface_channel, reason) => {
    expect(findings({ surface_channel })).toContain(reason);
  },
);

it.each<TaggedProfileScope>([
  { kind: 'PUBLICATION', publication_id: 'publication-1' },
  { kind: 'TENANT', tenant_id: 'tenant-1' },
  { kind: 'SCHOOL', tenant_id: 'tenant-1', leaf_school_id: 'school-1' },
])(
  'RELEASE-AUTH-AC-004 admits only the exact independently bound scope %j',
  (scope) => {
    const contract = withPrePrincipalContract(testProfileContract());
    contract.scope = scope;
    contract.operation_scope_kinds = {
      ...contract.operation_scope_kinds,
      ...Object.fromEntries(TEST_OPS.map((op) => [op, scope.kind])),
    };
    // A cohort-free PUBLICATION manifest is the baseline: it lists the three
    // pre-principal operations (ADR-007 section 6, T3 (ii)).
    const listed =
      scope.kind === 'PUBLICATION'
        ? withPrePrincipalOps(
            testProfileBody(testProfileContract().artifact_manifest_digest),
          )
        : {};
    expect(admit({ ...listed, scope }, context(contract)).ok).toBe(true);
  },
);
