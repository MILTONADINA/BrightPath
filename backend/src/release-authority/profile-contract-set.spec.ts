import * as manifestShape from './manifest-admission.helper-shape';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  readBootRuntimeInputs,
  validateBootstrapInput,
} from './boot-runtime-inputs.helper';
import { copyFileSync } from 'node:fs';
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
  const cohort: ProfileAdmissionContractSet['contracts'][number] = {
    ...common,
    scope: { kind: 'SCHOOL' },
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
  ).toEqual({ ...f.cohort, scope: school });
});

it('INV-SEC-265 refuses an absent PUBLICATION scope and preserves legacy exact scope', () => {
  const f = fixture();
  expect(
    f.admit(
      { ...f.pub, scope: { kind: 'PUBLICATION', publication_id: 'other' } },
      null,
    ),
  ).toEqual({ ok: false, findings: ['PUBLICATION_SCOPE_NOT_TARGET_KEY'] });
  expect(
    selectProfileContract(f.installed, {
      kind: 'PUBLICATION',
      publication_id: 'other',
    }),
  ).toBeUndefined();
  expect(selectProfileContract(undefined, school)).toBeUndefined();
  const legacy = { ...f.cohort, scope: school };
  expect(selectProfileContract(legacy, school)).toBe(legacy);
  expect(
    f.admit({ ...f.body, scope: { ...school, leaf_school_id: 'school-2' } }),
  ).toMatchObject({ ok: true });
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

it('INV-SEC-265 refuses an unknown kind-only contract instead of treating it as TENANT', () => {
  const f = fixture();
  expect(
    isInstalledProfileContract({
      ...f.installed,
      contracts: [{ ...f.cohort, scope: { kind: 'UNKNOWN' } }],
    }),
  ).toBe(false);
});

it('INV-SEC-265 rejects malformed evidence and dependencies before selecting a contract', () => {
  const f = fixture();
  for (const [changes, finding] of [
    [{ evidence_digests: null }, 'EVIDENCE_DIGESTS_INVALID'],
    [{ dependencies: { absent: [] } }, 'DEPENDENCY_OWNER_NOT_ENABLED:absent'],
  ] as const) {
    expect(
      admitProfileManifest(
        signEnvelope({ ...f.body, ...changes }, [signer]),
        f.ctx,
        new Set([artifact]),
        { manifest_digest: manifestDigest(f.pub), sequence: 2 },
        f.pub,
      ),
    ).toMatchObject({ ok: false, findings: expect.arrayContaining([finding]) });
  }
});

it('INV-SEC-265 refuses two SCHOOL contracts even when both kind-only entries are complete', () => {
  const f = fixture();
  expect(
    isInstalledProfileContract({
      ...f.installed,
      contracts: [f.cohort, { ...f.cohort }],
    }),
  ).toBe(false);
});

it('INV-SEC-265 refuses SCHOOL ids in a set but keeps legacy exact-scope admission', () => {
  const f = fixture();
  const legacy = { ...f.cohort, scope: school };
  expect(
    isInstalledProfileContract({
      ...f.installed,
      contracts: [f.publication, legacy],
    }),
  ).toBe(false);
  expect(isInstalledProfileContract(legacy)).toBe(true);
  f.ctx.profile_contract = legacy;
  expect(
    f.admit({ ...f.body, scope: { ...school, leaf_school_id: 'school-2' } }),
  ).toEqual({ ok: false, findings: ['TAGGED_SCOPE_MISMATCH'] });
});

it('INV-SEC-265 TENANT contracts also select by kind and PUBLICATION remains exact', () => {
  const f = fixture();
  f.installed.contracts.push({ ...f.cohort, scope: { kind: 'TENANT' } });
  expect(isInstalledProfileContract(f.installed)).toBe(true);
  expect(
    selectProfileContract(f.installed, {
      kind: 'TENANT',
      tenant_id: 'tenant-2',
    })?.scope,
  ).toEqual({ kind: 'TENANT', tenant_id: 'tenant-2' });
  expect(
    selectProfileContract(f.installed, {
      kind: 'PUBLICATION',
      publication_id: 'other',
    }),
  ).toBeUndefined();
});

it('INV-SEC-265 retains defense-in-depth findings if an upstream shape guard is bypassed', () => {
  const f = fixture();
  const guard = jest
    .spyOn(manifestShape, 'isProfileManifestBody')
    .mockReturnValue(true);
  try {
    for (const [changes, finding] of [
      [{ dependencies: null }, 'DEPENDENCIES_INVALID'],
      [
        { dependencies: { [five[0]]: null } },
        `DEPENDENCIES_INVALID:${five[0]}`,
      ],
      [{ stream_bounds: null }, 'STREAM_BOUNDS_INVALID'],
      [{ abort_signals: null }, 'ABORT_SIGNALS_INVALID'],
      [{ enabled_operations: null }, 'OPERATIONS_INVALID'],
    ] as const) {
      expect(
        admitProfileManifest(
          signEnvelope({ ...f.body, ...changes }, [signer]),
          f.ctx,
          new Set([artifact]),
          { manifest_digest: manifestDigest(f.pub), sequence: 2 },
          f.pub,
        ),
      ).toMatchObject({
        ok: false,
        findings: expect.arrayContaining([finding]),
      });
    }
  } finally {
    guard.mockRestore();
  }
});

it('INV-SEC-265 bootstrap still refuses a widened operation set and unproven responses', () => {
  const f = fixture();
  const ctx = {
    ...f.ctx,
    observed_build: {
      members: testArtifactBody().members,
      client_contracts: testArtifactBody().client_contracts,
      provenance_digest: testArtifactBody().provenance_digest,
    },
    policy: testPolicy([
      { signer, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER'] },
    ]),
  };
  for (const [body, code] of [
    [
      { ...f.pub, sequence: 1, predecessor_digest: null },
      'BOOT_BASELINE_OPERATIONS_NOT_EXACT',
    ],
    [testBaselineBody(artifact), 'BOOT_BASELINE_RESPONSE_UNPROVEN'],
  ] as const) {
    expect(() =>
      validateBootstrapInput(
        {
          context: ctx,
          artifact_bytes: signEnvelope(testArtifactBody(), [signer]),
          baseline_bytes: signEnvelope(body, [signer]),
          baseline_digest: manifestDigest(body),
        },
        ctx.now,
      ),
    ).toThrow(code);
  }
});

it('INV-SEC-265 loads a pinned installed set and checks every member binding while leaving bootstrap single', async () => {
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
  const loaded = readBootRuntimeInputs(
    p.env,
    p.policy,
    p.policy_digest,
    identity,
    new Date(),
  );
  const original = selectProfileContract(
    loaded.profile_contract,
    p.baseline_body.scope,
  );
  if (!original) throw new Error('fixture contract missing');
  const checked: string[] = [];
  for (const [index, binding] of ['valid', 'artifact', 'catalogue'].entries()) {
    const dir = join(p.dir, `set-${index}`);
    mkdirSync(dir);
    const second = {
      ...original,
      scope: { kind: 'SCHOOL' },
      ...(binding === 'artifact'
        ? { artifact_manifest_digest: sha256Digest('other artifact') }
        : {}),
      ...(binding === 'catalogue'
        ? { catalogue_digest: sha256Digest('other catalogue') }
        : {}),
    };
    const installed = {
      schema: PROFILE_CONTRACT_SET_SCHEMA,
      contracts: [original, second],
    };
    const bytes = JSON.stringify(installed);
    writeFileSync(join(dir, 'profile-contract.json'), bytes, { mode: 0o444 });
    for (const name of ['baseline-contract.json', 'baseline-profile.json'])
      copyFileSync(join(p.dir, name), join(dir, name));
    const policy = {
      ...p.policy,
      runtime: {
        ...bootRuntimePins(p.policy),
        profile_contract_digest: sha256Digest(bytes),
      },
    };
    const load = () =>
      readBootRuntimeInputs(
        {
          ...p.env,
          BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(dir, 'policy.json'),
        },
        policy,
        p.policy_digest,
        identity,
        new Date(),
      );
    if (binding === 'valid') {
      expect(load().profile_contract).toEqual(installed);
      expect(load().bootstrap.context.profile_contract).toEqual(original);
    } else expect(load).toThrow('BOOT_PROFILE_CONTRACT_BINDING_MISMATCH');
    checked.push(binding);
  }
  // Unconditional: every member binding case above actually ran.
  expect(checked).toEqual(['valid', 'artifact', 'catalogue']);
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
