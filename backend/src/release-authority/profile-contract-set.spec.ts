import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBootRuntimeInputs } from './boot-runtime-inputs.helper';
import { bootRuntimePins } from './boot-policy-v2.helper';
import { createProductionBootProbe } from './production-boot-probe.helper';
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  PROFILE_CONTRACT_SET_SCHEMA,
  isInstalledProfileContract,
  selectProfileContract,
  type ProfileAdmissionContractSet,
} from './profile-contract-set.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type {
  ProfileAdmissionContract,
  ProfileManifestBody,
} from './release-authority.types';
import {
  bootRuntimeUnitFixture,
  bootRuntimeUnitDb,
} from './testing/boot-runtime-unit.spec-helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_OPS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testPublicationScope,
  testSigner,
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const signer = testSigner('contract-set-signer');
const artifact = manifestDigest(testArtifactBody());
const extra = [
  'identity.platform_administrator.invitation_issue',
  'auth.bff.setup_complete',
];
const five = [...TEST_PRE_PRINCIPAL_OPS, ...extra];
const ids = new Set([...five, ...TEST_OPS]);
const school = {
  kind: 'SCHOOL' as const,
  tenant_id: 'tenant-1',
  leaf_school_id: 'school-1',
};
function fixture() {
  const base = withPrePrincipalContract(testProfileContract());
  const bindings = [
    ...base.bindings,
    ...extra.map((op) => ({
      catalogue_operation_id: op,
      requirement_id: 'BP-PRACTICE-001',
      acceptance_id: 'PRACTICE-AC-001',
      evidence_digest: sha256Digest('evidence'),
    })),
  ];
  const common = {
    ...base,
    bindings,
    operation_dependencies: Object.fromEntries([...ids].map((op) => [op, []])),
    credential_channels: Object.fromEntries(
      [...ids].map((op) => [op, ['BFF_SESSION' as const]]),
    ),
  };
  const publication: ProfileAdmissionContract = {
    ...common,
    scope: testPublicationScope(),
    operation_scope_kinds: Object.fromEntries(
      [...ids].map((op) => [op, 'PUBLICATION' as const]),
    ),
  };
  const cohort: ProfileAdmissionContract = {
    ...common,
    scope: school,
    operation_scope_kinds: {
      ...publication.operation_scope_kinds,
      ...Object.fromEntries(TEST_OPS.map((op) => [op, 'SCHOOL' as const])),
    },
  };
  const installed: ProfileAdmissionContractSet = {
    schema: PROFILE_CONTRACT_SET_SCHEMA,
    contracts: [publication, cohort],
  };
  const pub = testBaselineBody(artifact, {
    sequence: 2,
    predecessor_digest: manifestDigest(testBaselineBody(artifact)),
    enabled_operations: five,
    evidence_bindings: bindings.filter((b) =>
      five.includes(b.catalogue_operation_id),
    ),
    credential_channels: Object.fromEntries(
      five.map((op) => [op, ['BFF_SESSION']]),
    ),
    dependencies: {},
  });
  const body = withPrePrincipalOps(
    testProfileBody(artifact, {
      scope: school,
      cohort: { cohort_id: 'practice', revision: 1 },
      sequence: 3,
      predecessor_digest: manifestDigest(pub),
      dependencies: {},
    }),
  );
  body.enabled_operations.push(...extra);
  body.evidence_bindings = bindings.map((b) => ({ ...b }));
  body.credential_channels = Object.fromEntries(
    body.enabled_operations.map((op) => [op, ['BFF_SESSION']]),
  );
  const ctx: AdmissionContext = {
    policy: testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: ids,
    profile_contract: installed,
    now: new Date('2026-06-01T00:00:00Z'),
  };
  const admit = (
    candidate: ProfileManifestBody,
    baseline: ProfileManifestBody | null = pub,
  ) =>
    admitProfileManifest(
      signEnvelope(candidate, [signer]),
      ctx,
      new Set([artifact]),
      {
        manifest_digest: candidate.predecessor_digest ?? '',
        sequence: candidate.sequence - 1,
      },
      baseline,
    );
  return { installed, publication, cohort, pub, body, ctx, admit };
}

it('INV-SEC-265 selects complete PUBLICATION and SCHOOL contracts for five-operation containment without order dependence', () => {
  const f = fixture();
  expect(isInstalledProfileContract(f.installed)).toBe(true);
  expect(f.admit(f.pub, null)).toMatchObject({ ok: true });
  const result = f.admit(f.body);
  expect(result.ok ? [] : result.findings).toEqual([]);
  expect(f.admit(f.body)).toMatchObject({ ok: true });
  f.installed.contracts.reverse();
  expect(f.admit(f.pub, null)).toMatchObject({ ok: true });
  expect(f.admit(f.body)).toMatchObject({ ok: true });
  expect(
    selectProfileContract(f.installed, {
      leaf_school_id: 'school-1',
      kind: 'SCHOOL',
      tenant_id: 'tenant-1',
    }),
  ).toBe(f.cohort);
});

it('INV-SEC-265 refuses an absent exact scope with TAGGED_SCOPE_MISMATCH', () => {
  const f = fixture();
  expect(
    f.admit({ ...f.body, scope: { ...school, leaf_school_id: 'school-2' } }),
  ).toEqual({ ok: false, findings: ['TAGGED_SCOPE_MISMATCH'] });
  expect(selectProfileContract(undefined, school)).toBeUndefined();
  expect(selectProfileContract(f.cohort, school)).toBe(f.cohort);
});

it.each(['binding', 'evidence'])(
  'INV-SEC-265 refuses SCHOOL %s available only in the OTHER contract',
  (missing) => {
    const f = fixture();
    if (missing === 'binding')
      f.cohort.bindings = f.cohort.bindings.filter(
        (b) => b.catalogue_operation_id !== extra[0],
      );
    else f.cohort.evidence = {};
    const result = f.admit(f.body);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('cross-contract borrowing admitted');
    expect(result.findings).toContain(
      missing === 'binding'
        ? `REQUIREMENT_EVIDENCE_MISSING:${extra[0]}`
        : `EVIDENCE_UNRECOGNIZED:${sha256Digest('evidence')}`,
    );
    expect(f.admit(f.pub, null)).toMatchObject({ ok: true });
  },
);

it('INV-SEC-265 rejects malformed contracts and sets without changing legacy object validation', () => {
  const f = fixture();
  expect(isInstalledProfileContract(f.publication)).toBe(true);
  for (const value of [
    null,
    [],
    {},
    { ...f.installed, contracts: [] },
    { ...f.installed, schema: 'wrong' },
    { ...f.installed, extra: true },
    { ...f.installed, contracts: [f.publication, {}] },
    {
      ...f.installed,
      contracts: [
        f.cohort,
        {
          ...f.cohort,
          scope: {
            leaf_school_id: 'school-1',
            tenant_id: 'tenant-1',
            kind: 'SCHOOL',
          },
        },
      ],
    },
  ])
    expect(isInstalledProfileContract(value)).toBe(false);
});

it('INV-SEC-265 boot refuses duplicate scope, empty list, wrong schema and extra key; pin mismatch precedes parsing', async () => {
  const p = bootRuntimeUnitFixture();
  const db = bootRuntimeUnitDb();
  const probe = await createProductionBootProbe(p.env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  const identity = probe.buildIdentity(p.policy, {
    ...probe.observe(),
    target: p.policy.deployment_targets[0],
  });
  if (!identity.ok) throw new Error(identity.findings.join(','));
  const c = readBootRuntimeInputs(
    p.env,
    p.policy,
    p.policy_digest,
    identity,
    new Date(),
  ).profile_contract;
  const values = [
    { schema: PROFILE_CONTRACT_SET_SCHEMA, contracts: [c, c] },
    { schema: PROFILE_CONTRACT_SET_SCHEMA, contracts: [] },
    { schema: 'wrong', contracts: [c] },
    { schema: PROFILE_CONTRACT_SET_SCHEMA, contracts: [c], extra: true },
    { schema: PROFILE_CONTRACT_SET_SCHEMA, contracts: [{}] },
  ];
  for (const [index, value] of values.entries()) {
    const dir = join(p.dir, `invalid-${index}`);
    mkdirSync(dir);
    const bytes = JSON.stringify(value);
    writeFileSync(join(dir, 'profile-contract.json'), bytes, { mode: 0o444 });
    const env = {
      ...p.env,
      BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(dir, 'policy.json'),
    };
    const policy = {
      ...p.policy,
      runtime: {
        ...bootRuntimePins(p.policy),
        profile_contract_digest: sha256Digest(bytes),
      },
    };
    expect(() =>
      readBootRuntimeInputs(env, policy, p.policy_digest, identity, new Date()),
    ).toThrow('BOOT_PROFILE_CONTRACT_INVALID');
  }
  const dir = join(p.dir, 'bad-pin');
  mkdirSync(dir);
  writeFileSync(join(dir, 'profile-contract.json'), '{', { mode: 0o444 });
  expect(() =>
    readBootRuntimeInputs(
      {
        ...p.env,
        BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(dir, 'policy.json'),
      },
      p.policy,
      p.policy_digest,
      identity,
      new Date(),
    ),
  ).toThrow('BOOT_PROFILE_CONTRACT_DIGEST_MISMATCH');
});
