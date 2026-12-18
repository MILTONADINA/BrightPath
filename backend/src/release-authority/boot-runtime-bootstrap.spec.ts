/** INV-AUTHZ-130 / Amendment 4 §8: Jest coverage of the real v2 installation
 * path, not a source census or a child-process-only proof. Throwaway practice
 * signatures and transactional in-memory delegates are unit fixtures only.
 */
import { mkdtempSync } from '../../test/temp-root';
import { chmodSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import {
  readBootRuntimeInputs,
  validateBootstrapInput,
} from './boot-runtime-inputs.helper';
import { installBootBaseline } from './boot-baseline-install.helper';
import { measureRuntimeBuild } from './runtime-build-measurement.helper';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import { bootRuntimePins } from './boot-policy-v2.helper';
import { manifestDigest } from './manifest-admission.helper';
import {
  bootRuntimeUnitFixture,
  bootRuntimeUnitDb,
} from './testing/boot-runtime-unit.spec-helper';

jest.setTimeout(120_000);
let p: ReturnType<typeof bootRuntimeUnitFixture>;
let db: ReturnType<typeof bootRuntimeUnitDb>;
beforeAll(() => {
  p = bootRuntimeUnitFixture();
});
beforeEach(() => {
  db = bootRuntimeUnitDb();
});

async function inputs() {
  const probe = await createProductionBootProbe(p.env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  const observation = {
    ...probe.observe(),
    target: p.policy.deployment_targets[0],
  };
  const identity = probe.buildIdentity(p.policy, observation);
  if (!identity.ok) throw new Error(identity.findings.join(','));
  return readBootRuntimeInputs(
    p.env,
    p.policy,
    p.policy_digest,
    identity,
    new Date(),
  );
}
async function install() {
  return installProductionBoot(
    p.env,
    await createProductionBootProbe(p.env, db.prisma, {
      artifactRoot: p.artifact_root,
    }),
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
}

it('installs two admitted manifests and one exact ENABLED baseline; exact replay is a no-op', async () => {
  expect((await install()).findings).toEqual([]);
  const before = await db.prisma.release_authority_audit.findMany();
  expect(before.map((r) => r.action).sort()).toEqual([
    'ADMIT_ARTIFACT',
    'BOOTSTRAP_BASELINE',
  ]);
  expect(await db.prisma.release_authority_manifests.count()).toBe(2);
  expect(
    await db.prisma.release_authority_activations.findMany(),
  ).toMatchObject([
    {
      state: 'ENABLED',
      manifest_digest: manifestDigest(p.baseline_body),
      row_version: 1,
    },
  ]);
  expect((await install()).findings).toEqual([]);
  expect(await db.prisma.release_authority_audit.findMany()).toEqual(before);
  expect(await db.prisma.release_authority_boot_installations.count()).toBe(1);
});

it('records a different bootstrap pin once without changing the previously enabled baseline', async () => {
  expect((await install()).findings).toEqual([]);
  const { bootstrap } = await inputs();
  const candidate = {
    target_key: p.target_key,
    boot_policy_digest: p.policy_digest,
    anti_rollback_version: 1,
    root_key_id: p.root.key_id,
    receipt_digest: sha256Digest('fixture receipt'),
    idempotency_key: 'b71-pin-note',
  };
  const changed = {
    ...bootstrap,
    baseline_digest: sha256Digest('different baseline'),
  };
  const before = await db.prisma.release_authority_activations.findMany();
  // The installer is normally called within the recorder transaction.
  await db.prisma.$transaction((tx) =>
    installBootBaseline(tx, candidate, changed, true),
  );
  await db.prisma.$transaction((tx) =>
    installBootBaseline(tx, candidate, changed, true),
  );
  expect(await db.prisma.control_plane_audit_facts.count()).toBe(1);
  expect(await db.prisma.control_plane_audit_facts.findFirst()).toMatchObject({
    action: 'BOOTSTRAP_BASELINE_NOT_APPLIED',
    outcome_code: 'TARGET_ALREADY_BOOTSTRAPPED',
  });
  expect(await db.prisma.release_authority_activations.findMany()).toEqual(
    before,
  );
});

it('validates exact baseline operations, signature and pinned digest again at database time', async () => {
  const { bootstrap } = await inputs();
  expect(
    validateBootstrapInput(bootstrap, new Date()).baseline.body
      .enabled_operations,
  ).toEqual(p.baseline_body.enabled_operations);
  expect(() =>
    validateBootstrapInput(
      { ...bootstrap, baseline_digest: sha256Digest('wrong') },
      new Date(),
    ),
  ).toThrow('BOOT_BASELINE_DIGEST_MISMATCH');
  expect(() =>
    validateBootstrapInput({ ...bootstrap, artifact_bytes: '{}' }, new Date()),
  ).toThrow();
  expect(() =>
    validateBootstrapInput({ ...bootstrap, baseline_bytes: '{}' }, new Date()),
  ).toThrow();
  const widened = {
    ...p.baseline_body,
    enabled_operations: [
      ...p.baseline_body.enabled_operations,
      'backend:GET /api/v1/health',
    ],
  };
  expect(() =>
    validateBootstrapInput(
      {
        ...bootstrap,
        baseline_bytes: p.sign(widened),
        baseline_digest: manifestDigest(widened),
      },
      new Date(),
    ),
  ).toThrow();
  expect(await db.prisma.release_authority_manifests.count()).toBe(0);
});

it('refuses a replay into an unbootstrapped target and leaves all state empty', async () => {
  const { bootstrap } = await inputs();
  await expect(
    db.prisma.$transaction((tx) =>
      installBootBaseline(
        tx,
        {
          target_key: p.target_key,
          boot_policy_digest: p.policy_digest,
          anti_rollback_version: 1,
          root_key_id: p.root.key_id,
          receipt_digest: sha256Digest('receipt'),
          idempotency_key: 'b71-replay',
        },
        bootstrap,
        true,
      ),
    ),
  ).rejects.toThrow('BOOT_BASELINE_TARGET_NOT_EMPTY');
  expect(await db.prisma.release_authority_manifests.count()).toBe(0);
  expect(await db.prisma.release_authority_audit.count()).toBe(0);
});

it('refuses runtime identity and contract pin mismatches before any admission write', async () => {
  const probe = await createProductionBootProbe(p.env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  const identity = probe.buildIdentity(p.policy, {
    ...probe.observe(),
    target: p.policy.deployment_targets[0],
  });
  if (!identity.ok) throw new Error(identity.findings.join(','));
  expect(() =>
    readBootRuntimeInputs(
      p.env,
      p.policy,
      p.policy_digest,
      { ...identity, observed_build: undefined },
      new Date(),
    ),
  ).toThrow('BOOT_RUNTIME_IDENTITY_MISSING');
  expect(() =>
    readBootRuntimeInputs(
      p.env,
      {
        ...p.policy,
        runtime: {
          ...bootRuntimePins(p.policy),
          profile_contract_digest: sha256Digest('wrong'),
        },
      },
      p.policy_digest,
      identity,
      new Date(),
    ),
  ).toThrow('BOOT_PROFILE_CONTRACT_DIGEST_MISMATCH');
  expect(() =>
    readBootRuntimeInputs(
      p.env,
      p.policy,
      p.policy_digest,
      { ...identity, artifact_manifest_digest: sha256Digest('wrong artifact') },
      new Date(),
    ),
  ).toThrow('BOOT_PROFILE_CONTRACT_BINDING_MISMATCH');
  expect(await db.prisma.release_authority_manifests.count()).toBe(0);
});

it('rejects writable and malformed protected runtime contracts', async () => {
  const probe = await createProductionBootProbe(p.env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  const identity = probe.buildIdentity(p.policy, {
    ...probe.observe(),
    target: p.policy.deployment_targets[0],
  });
  if (!identity.ok) throw new Error(identity.findings.join(','));
  const dir = mkdtempSync(join(tmpdir(), 'b71-contract-'));
  const file = join(dir, 'profile-contract.json');
  const env = {
    ...p.env,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(dir, 'boot-policy.json'),
  };
  writeFileSync(file, '{}', { mode: 0o600 });
  expect(() =>
    readBootRuntimeInputs(env, p.policy, p.policy_digest, identity, new Date()),
  ).toThrow();
  chmodSync(file, 0o444);
  const policy = {
    ...p.policy,
    runtime: {
      ...bootRuntimePins(p.policy),
      profile_contract_digest: sha256Digest('{}'),
    },
  };
  expect(() =>
    readBootRuntimeInputs(env, policy, p.policy_digest, identity, new Date()),
  ).toThrow('BOOT_PROFILE_CONTRACT_INVALID');
});

it('refuses duplicate contract keys even when their exact bytes match the pin', async () => {
  const probe = await createProductionBootProbe(p.env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  const identity = probe.buildIdentity(p.policy, {
    ...probe.observe(),
    target: p.policy.deployment_targets[0],
  });
  if (!identity.ok) throw new Error(identity.findings.join(','));
  const dir = mkdtempSync(join(tmpdir(), 'b71-duplicate-contract-'));
  const bytes = '{"scope":{},"scope":{}}';
  writeFileSync(join(dir, 'profile-contract.json'), bytes, { mode: 0o444 });
  const policy = {
    ...p.policy,
    runtime: {
      ...bootRuntimePins(p.policy),
      profile_contract_digest: sha256Digest(bytes),
    },
  };
  expect(() =>
    readBootRuntimeInputs(
      {
        ...p.env,
        BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(dir, 'policy.json'),
      },
      policy,
      p.policy_digest,
      identity,
      new Date(),
    ),
  ).toThrow('BOOT_PROFILE_CONTRACT_INVALID');
});

it.each(['artifact', 'baseline'])(
  'refuses a missing %s file rather than constructing bootstrap authority',
  async (missing) => {
    const probe = await createProductionBootProbe(p.env, db.prisma, {
      artifactRoot: p.artifact_root,
    });
    const identity = probe.buildIdentity(p.policy, {
      ...probe.observe(),
      target: p.policy.deployment_targets[0],
    });
    if (!identity.ok) throw new Error(identity.findings.join(','));
    const loaded = await inputs();
    const dir = mkdtempSync(join(tmpdir(), 'b71-missing-runtime-'));
    const bytes = JSON.stringify(loaded.profile_contract);
    for (const file of ['profile-contract.json', 'baseline-contract.json'])
      writeFileSync(join(dir, file), bytes, { mode: 0o444 });
    const env: Record<string, string | undefined> = {
      ...p.env,
      BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(dir, 'policy.json'),
    };
    if (missing === 'artifact')
      env.BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE = undefined;
    expect(() =>
      readBootRuntimeInputs(
        env,
        p.policy,
        p.policy_digest,
        identity,
        new Date(),
      ),
    ).toThrow(
      missing === 'artifact'
        ? 'BOOT_ARTIFACT_MANIFEST_MISSING'
        : 'BOOT_BASELINE_UNREADABLE',
    );
  },
);

it('measures nested bytes deterministically, detects changed bytes, and refuses empty trees and symlinks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'b71-build-'));
  const provenance = sha256Digest('fixture provenance');
  expect(() => measureRuntimeBuild(dir, provenance)).toThrow(
    'BOOT_BUILD_EMPTY',
  );
  mkdirSync(join(dir, 'nested'));
  writeFileSync(join(dir, 'nested', 'entry.js'), 'one');
  const first = measureRuntimeBuild(dir, provenance);
  expect(first).toEqual({
    members: [
      {
        kind: 'backend',
        digest: sha256Digest(
          canonicalJson({ 'nested/entry.js': sha256Digest('one') }),
        ),
      },
    ],
    provenance_digest: provenance,
  });
  writeFileSync(join(dir, 'nested', 'entry.js'), 'two');
  expect(measureRuntimeBuild(dir, provenance)).not.toEqual(first);
  symlinkSync(join(dir, 'nested', 'entry.js'), join(dir, 'linked'));
  expect(() => measureRuntimeBuild(dir, provenance)).toThrow(
    'BOOT_BUILD_MEMBER_UNMEASURED',
  );
});

it.each([
  ['manifest', 'BOOT_BASELINE_TARGET_NOT_EMPTY'],
  ['fence', 'BOOT_BASELINE_TARGET_NOT_EMPTY'],
  ['population', 'NOT_ENABLED'],
  ['clock', 'BOOT_BASELINE_CLOCK_UNAVAILABLE'],
  ['bytes', 'envelope:MISSING_FIELD:body'],
  ['revocation', 'BOOT_BASELINE_KEY_REVOKED'],
])(
  'refuses %s and rolls back the installation receipt with the baseline',
  async (attack, refusal) => {
    const { bootstrap } = await inputs();
    if (attack === 'manifest')
      db.tables.release_authority_manifests.rows.push({
        target_key: p.target_key,
      });
    if (attack === 'fence')
      db.tables.release_authority_fences.rows.push({
        target_key: p.target_key,
      });
    if (attack === 'population') db.reads.present = true;
    if (attack === 'clock') db.reads.now = null;
    if (attack === 'revocation')
      db.tables.release_authority_key_revocations.rows.push({
        target_key: p.target_key,
        key_id: p.policy.keys[0].key_id,
      });
    const result = await new ReleaseAuthorityBootInstallationStore(
      db.prisma,
    ).record(
      {
        target_key: p.target_key,
        boot_policy_digest: p.policy_digest,
        anti_rollback_version: 1,
        root_key_id: p.root.key_id,
        receipt_digest: sha256Digest('unit receipt'),
        idempotency_key: 'b71-refused',
      },
      attack === 'bytes' ? { ...bootstrap, baseline_bytes: '{}' } : bootstrap,
    );
    expect(result).toEqual({ ok: false, findings: [refusal] });
    expect(await db.prisma.release_authority_boot_installations.count()).toBe(
      0,
    );
    expect(await db.prisma.release_authority_activations.count()).toBe(0);
    expect(await db.prisma.release_authority_audit.count()).toBe(0);
  },
);
