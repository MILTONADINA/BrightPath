/** INV-AUTHZ-130 / ADR-007 Amendment 4 §8. Real loader, practice signatures and SQL triggers. */
import {
  appendFileSync,
  chmodSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
  bootRuntimePins,
} from './boot-policy-v2.helper';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { bootControlContext } from './release-authority-control-context.helper';
import { manifestDigest } from './manifest-admission.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { verifyOwnerReceipt } from './owner-receipt.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type { ProfileManifestBody } from './release-authority.types';
import {
  generatePractice,
  type GeneratedPractice,
} from './testing/practice-generated-root.fixtures';
import { signEnvelope } from './testing/release-authority.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';

jest.setTimeout(120_000);
const write = (file: string, bytes: string) => {
  chmodSync(file, 0o600);
  writeFileSync(file, bytes);
  chmodSync(file, 0o444);
};

let db: ReleaseAuthorityDb;
let p: GeneratedPractice;
beforeEach(async () => {
  p = generatePractice('practice-boot-v2', 'practice-local', true);
  db = await startReleaseAuthorityDb();
});
afterEach(async () => {
  await db.stop();
});

async function install(env = p.env) {
  const probe = await createProductionBootProbe(env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  return installProductionBoot(
    env,
    probe,
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
}
function policy(change: (value: typeof p.policy) => void) {
  const value = { ...p.policy };
  change(value);
  const bytes = JSON.stringify(value);
  write(p.env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE, bytes);
  p.env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST = sha256Digest(bytes);
  const receipt: { body: Record<string, unknown> } = JSON.parse(
    // Generated signed input, not implementation source. The loader below
    // verifies the replacement receipt and the tests assert durable effects.
    readFileSync(join(p.dir, 'boot-receipt.json'), 'utf8'),
  );
  const signed = signEnvelope(
    {
      ...receipt.body,
      boot_policy_digest: sha256Digest(bytes),
      anti_rollback_version: value.policy_version,
      idempotency_key: `practice-reinstall-${value.policy_version}`,
    },
    [p.root],
  );
  write(p.env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE, signed);
  p.env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST = sha256Digest(signed);
}
async function unchanged() {
  expect(await db.prisma.release_authority_boot_installations.count()).toBe(0);
  expect(await db.prisma.release_authority_manifests.count()).toBe(0);
  expect(await db.prisma.release_authority_audit.count()).toBe(0);
  expect(await db.prisma.release_authority_fences.count()).toBe(0);
}

function pinBaseline(body: ProfileManifestBody) {
  write(join(p.dir, 'baseline-profile.json'), p.sign(body));
  policy((value) => {
    value.runtime = {
      ...bootRuntimePins(p.policy),
      bootstrap_baseline_digest: manifestDigest(body),
    };
  });
}

it('atomically enables exactly the pinned baseline and exact receipt replay is a no-op', async () => {
  const installed = await install();
  expect(installed.findings).toEqual([]);
  expect(JSON.parse(installed.source.policy_bytes ?? '{}').schema).toBe(
    BOOT_POLICY_V2_SCHEMA,
  );
  expect(
    await db.prisma.release_authority_activations.findMany(),
  ).toMatchObject([
    {
      state: 'ENABLED',
      manifest_digest: manifestDigest(p.baseline_body),
      row_version: 1,
    },
  ]);
  const before = await db.prisma.release_authority_audit.findMany();
  expect(before.map((r) => r.action).sort()).toEqual([
    'ADMIT_ARTIFACT',
    'BOOTSTRAP_BASELINE',
  ]);
  const readback = () => db.prisma.$queryRaw`
    SELECT a.manifest_digest, a.state, a.row_version, f.generation
    FROM public.release_authority_activations a
    JOIN public.release_authority_manifests m USING (manifest_digest, target_key)
    JOIN public.release_authority_fences f USING (target_key)
    WHERE a.target_key = ${p.target_key} AND a.cohort_id IS NULL
      AND m.manifest_bytes::jsonb->'body'->'scope'->>'kind' = 'PUBLICATION'`;
  const baselineReadback = await readback();
  expect(baselineReadback).toEqual([
    {
      manifest_digest: manifestDigest(p.baseline_body),
      state: 'ENABLED',
      row_version: 1,
      generation: 1n,
    },
  ]);
  expect((await install()).findings).toEqual([]);
  expect(await db.prisma.release_authority_audit.findMany()).toEqual(before);
  expect(await readback()).toEqual(baselineReadback);
  const context = bootControlContext(installed.source, p.env, new Date());
  expect(context?.observed_build).toEqual(p.observed_build);
  expect(context?.profile_contract?.scope.kind).toBe('SCHOOL');
  const gate = new ReleaseAuthorityGate(
    new ReleaseAuthorityStore(db.prisma),
    installed.source,
  );
  await expect(
    gate.admitRestricted(
      new ExecutionContextHost([
        { method: 'POST', route: { path: '/api/v1/auth/web-session/login' } },
      ]),
    ),
  ).resolves.toBe(true);
  process.stdout.write(
    'BOOT_V2_PROOF baseline=ENABLED receipt_replay=no-op login_ingress=admitted context=measured\n',
  );
});

it('refuses a second bootstrap effect while accepting a higher signed boot policy', async () => {
  expect((await install()).findings).toEqual([]);
  const before = await db.prisma.release_authority_audit.count();
  policy((value) => {
    value.policy_version = 2;
  });
  expect((await install()).findings).toEqual([]);
  expect(await db.prisma.release_authority_boot_installations.count()).toBe(2);
  expect(await db.prisma.release_authority_audit.count()).toBe(before);
  expect(await db.prisma.release_authority_activations.count()).toBe(1);
});

it('a new policy with a different bootstrap digest records one note and installs nothing', async () => {
  expect((await install()).findings).toEqual([]);
  const before = await db.prisma.release_authority_activations.findMany();
  policy((value) => {
    value.policy_version = 2;
    value.runtime = {
      ...bootRuntimePins(p.policy),
      bootstrap_baseline_digest: sha256Digest('new baseline'),
    };
  });
  expect((await install()).findings).toEqual([]);
  expect((await install()).findings).toEqual([]);
  expect(await db.prisma.release_authority_activations.findMany()).toEqual(
    before,
  );
  expect(await db.prisma.release_authority_audit.count()).toBe(2);
  expect(await db.prisma.control_plane_audit_facts.findMany()).toMatchObject([
    {
      action: 'BOOTSTRAP_BASELINE_NOT_APPLIED',
      outcome_code: 'TARGET_ALREADY_BOOTSTRAPPED',
    },
  ]);
  expect(await db.prisma.control_plane_audit_facts.count()).toBe(1);
});

it('refuses a different bootstrap digest', async () => {
  policy((value) => {
    value.runtime = {
      ...bootRuntimePins(p.policy),
      bootstrap_baseline_digest: sha256Digest('different baseline'),
    };
  });
  expect((await install()).findings).toEqual(['BOOT_BASELINE_DIGEST_MISMATCH']);
  await unchanged();
});

it('refuses a lower anti-rollback version', async () => {
  const store = new ReleaseAuthorityBootInstallationStore(db.prisma);
  expect(
    await store.record({
      target_key: p.target_key,
      anti_rollback_version: 5,
      idempotency_key: 'practice-higher',
      receipt_digest: sha256Digest('higher receipt'),
      boot_policy_digest: sha256Digest('higher policy'),
      root_key_id: p.root.key_id,
    }),
  ).toEqual({ ok: true, replay: false });
  expect((await install()).findings).toEqual([
    'BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC',
  ]);
  expect(await db.prisma.release_authority_manifests.count()).toBe(0);
});

it.each(['unsigned', 'wrongly signed'])(
  'refuses an %s baseline payload',
  async (variant) => {
    const bytes =
      variant === 'unsigned'
        ? JSON.stringify({ body: p.baseline_body, signatures: [] })
        : signEnvelope(p.baseline_body, [p.root]);
    write(join(p.dir, 'baseline-profile.json'), bytes);
    expect((await install()).findings.length).toBeGreaterThan(0);
    await unchanged();
  },
);

it('refuses missing build identity before recording', async () => {
  const probe = await createProductionBootProbe(p.env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  const result = await installProductionBoot(
    p.env,
    {
      observe: () => probe.observe(),
      buildIdentity: () => ({
        ok: true,
        catalogue: {
          digest: p.catalogue_digest,
          ids: probe.observe().catalogue_ids,
        },
        artifact_manifest_digest: p.artifact_digest,
      }),
    },
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
  expect(result.findings).toEqual(['BOOT_RUNTIME_IDENTITY_MISSING']);
  await unchanged();
});

it('refuses a practice root on a non-practice target', async () => {
  policy((value) => {
    value.deployment_targets = [
      {
        kind: 'SELF_HOSTED',
        instance_id: 'practice-boot-v2',
        environment: 'production',
      },
    ];
  });
  const env = { ...p.env, BRIGHTPATH_RELEASE_ENVIRONMENT: 'production' };
  expect((await install(env)).findings).toEqual([
    'PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET',
    'PRACTICE_POLICY_MIXED',
  ]);
  await unchanged();
});

it('refuses a missing root receipt', async () => {
  const env = { ...p.env };
  delete env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE;
  delete env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST;
  expect((await install(env)).findings).toEqual(['BOOT_RECEIPT_MISSING']);
  await unchanged();
});

it('section8-a refuses a forged root receipt over the pinned v2 policy', async () => {
  const file = p.env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE;
  const receipt: { body: Record<string, unknown> } = JSON.parse(
    readFileSync(file, 'utf8'),
  );
  // Legitimate root id, but the generator's OTHER disposable key signs it.
  const bytes = signEnvelope(receipt.body, [
    { ...p.owner, key_id: p.root.key_id },
  ]);
  write(file, bytes);
  p.env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST = sha256Digest(bytes);
  expect((await install()).findings).toEqual([
    'BOOT_RECEIPT_SIGNATURE_INVALID',
  ]);
  await unchanged();
});

it('section8-c refuses one more operation even when all reviewed declarations match', async () => {
  const extra = 'backend:GET /api/v1/auth/web-session/status';
  const binding = {
    ...p.baseline_body.evidence_bindings[0],
    catalogue_operation_id: extra,
  };
  const body: ProfileManifestBody = {
    ...p.baseline_body,
    enabled_operations: [...p.baseline_body.enabled_operations, extra],
    evidence_bindings: [...p.baseline_body.evidence_bindings, binding],
    stream_bounds: {
      ...p.baseline_body.stream_bounds,
      [extra]: { max_bytes: 1024, chunk_bytes: 1024 },
    },
    credential_channels: {
      ...p.baseline_body.credential_channels,
      [extra]: ['BFF_SESSION'],
    },
  };
  const contract = {
    ...p.baseline_contract,
    bindings: body.evidence_bindings,
    operation_scope_kinds: {
      ...p.baseline_contract.operation_scope_kinds,
      [extra]: 'PUBLICATION',
    },
    credential_channels: body.credential_channels,
  };
  const bytes = JSON.stringify(contract);
  write(join(p.dir, 'baseline-contract.json'), bytes);
  write(join(p.dir, 'baseline-profile.json'), p.sign(body));
  policy((value) => {
    value.runtime = {
      ...bootRuntimePins(p.policy),
      bootstrap_baseline_digest: manifestDigest(body),
      bootstrap_contract_digest: sha256Digest(bytes),
    };
  });
  expect((await install()).findings).toEqual([
    'BOOT_BASELINE_OPERATIONS_NOT_EXACT',
  ]);
  await unchanged();
});

it('section8-c refuses one fewer operation even with a signed matching policy pin', async () => {
  const dropped = p.baseline_body.enabled_operations[2];
  const body = {
    ...p.baseline_body,
    enabled_operations: p.baseline_body.enabled_operations.filter(
      (op) => op !== dropped,
    ),
  };
  pinBaseline(body);
  expect((await install()).findings).toEqual([
    `BASELINE_PRE_PRINCIPAL_MISSING:${dropped}`,
  ]);
  await unchanged();
});

it('section8-c refuses unproven opaque responses despite a re-pinned reviewed contract', async () => {
  const contract = { ...p.baseline_contract };
  delete contract.pre_principal_response_proof;
  const bytes = JSON.stringify(contract);
  write(join(p.dir, 'baseline-contract.json'), bytes);
  policy((value) => {
    value.runtime = {
      ...bootRuntimePins(p.policy),
      bootstrap_contract_digest: sha256Digest(bytes),
    };
  });
  expect((await install()).findings).toEqual([
    'PRE_PRINCIPAL_RESPONSE_EVIDENCE_INVALID',
  ]);
  await unchanged();
});

it('section8-audit writes one digest-only bootstrap record across restarts', async () => {
  expect((await install()).findings).toEqual([]);
  const rows = await db.prisma.release_authority_audit.findMany({
    where: { action: 'BOOTSTRAP_BASELINE' },
  });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    target_key: p.target_key,
    manifest_digest: manifestDigest(p.baseline_body),
    request_digest: p.env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST,
    owner_receipt_digest: p.env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST,
    actor_ref: 'signed-boot-installation',
    from_state: null,
    to_state: 'ENABLED',
    generation: 1n,
  });
  // Closed row schema: no payload, credential, signing material or free-text slot.
  expect(Object.keys(rows[0]).sort()).toEqual(
    [
      'id',
      'target_key',
      'manifest_digest',
      'action',
      'from_state',
      'to_state',
      'intent_id',
      'idempotency_key',
      'request_id',
      'effect_id',
      'generation',
      'actor_ref',
      'request_digest',
      'owner_receipt_digest',
      'anti_rollback_approved',
      'committed_at',
    ].sort(),
  );
  expect((await install()).findings).toEqual([]);
  expect(
    await db.prisma.release_authority_audit.findMany({
      where: { action: 'BOOTSTRAP_BASELINE' },
    }),
  ).toEqual(rows);
});

it('refuses extra operations even when the baseline is signed and the policy pins it', async () => {
  const body = {
    ...p.baseline_body,
    enabled_operations: [
      ...p.baseline_body.enabled_operations,
      'backend:GET /api/v1/health',
    ],
  };
  write(join(p.dir, 'baseline-profile.json'), p.sign(body));
  policy((value) => {
    value.runtime = {
      ...bootRuntimePins(p.policy),
      bootstrap_baseline_digest: manifestDigest(body),
    };
  });
  expect((await install()).findings.length).toBeGreaterThan(0);
  await unchanged();
});

it.each(['provider', 'application'])(
  'non-empty population refuses: %s accounts',
  async (population) => {
    if (population === 'provider')
      await db.prisma
        .$executeRaw`INSERT INTO auth.users (id) VALUES ('20000000-0000-4000-8000-000000000001')`;
    else
      await db.prisma
        .$executeRaw`INSERT INTO public.profiles (id) VALUES ('20000000-0000-4000-8000-000000000001')`;
    expect((await install()).findings).toEqual(['NOT_ENABLED']);
    await unchanged();
  },
);

it('refuses a modified reviewed profile contract before recording', async () => {
  write(join(p.dir, 'profile-contract.json'), '{}');
  expect((await install()).findings).toEqual([
    'BOOT_PROFILE_CONTRACT_DIGEST_MISMATCH',
  ]);
  await unchanged();
});

it.each([
  'profile_contract_digest',
  'bootstrap_baseline_digest',
  'bootstrap_contract_digest',
])('refuses a V2 policy missing its %s pin', async (pin) => {
  policy((value) => {
    const runtime: Record<string, unknown> = { ...bootRuntimePins(p.policy) };
    delete runtime[pin];
    value.runtime = runtime;
  });
  expect((await install()).findings).toEqual(['BOOT_RUNTIME_PINS_INVALID']);
  await unchanged();
});

it('refuses a modified reviewed bootstrap contract before recording', async () => {
  write(join(p.dir, 'baseline-contract.json'), '{}');
  expect((await install()).findings).toEqual([
    'BOOT_PROFILE_CONTRACT_DIGEST_MISMATCH',
  ]);
  await unchanged();
});

it('control context refuses a V2 source missing either measured runtime input', async () => {
  const installed = await install();
  expect(installed.findings).toEqual([]);
  for (const missing of ['observed_build', 'profile_contract'] as const) {
    const incomplete = { ...installed.source };
    delete incomplete[missing];
    expect(bootControlContext(incomplete, p.env, new Date())).toBeNull();
  }
});

it('V1 stays closed when V2 runtime pins are supplied', async () => {
  policy((value) => {
    value.schema = 'brightpath.release-boot-policy.v1';
    value.control_plane_operations = [...CONTROL_PLANE_V2_OPERATIONS];
  });
  expect((await install()).findings.length).toBeGreaterThan(0);
  await unchanged();
});

it('a restart never re-enables a suspended bootstrap baseline', async () => {
  expect((await install()).findings).toEqual([]);
  const store = new ReleaseAuthorityStore(db.prisma);
  expect(
    await store.transition(
      {
        target_key: p.target_key,
        manifest_digest: manifestDigest(p.baseline_body),
        from: 'ENABLED',
        to: 'SUSPENDED',
        expected_row_version: 1,
        intent_id: 'practice-stop-baseline',
        request_id: 'practice-stop-request',
        actor_ref: 'practice-owner',
      },
      p.policy,
    ),
  ).toMatchObject({ outcome: 'COMMITTED', state: 'SUSPENDED' });
  const audits = await db.prisma.release_authority_audit.count();
  expect((await install()).findings).toEqual([]);
  expect(await db.prisma.release_authority_audit.count()).toBe(audits);
  expect(
    await db.prisma.release_authority_activations.findFirst(),
  ).toMatchObject({ state: 'SUSPENDED', row_version: 2 });
});

it('refuses artifact members that differ from independently measured build bytes', async () => {
  const file = join(p.artifact_root, 'auth/bff-web-session.controller.js');
  chmodSync(file, 0o600);
  appendFileSync(file, '\n');
  chmodSync(file, 0o444);
  expect((await install()).findings).toEqual([
    'ARTIFACT_MEMBER_DIGEST_MISMATCH:backend',
  ]);
  await unchanged();
});

it('the generated signed school profile and WIDEN payload admit and stage using only the installed context', async () => {
  const installed = await install();
  expect(installed.findings).toEqual([]);
  const context = bootControlContext(installed.source, p.env, new Date());
  if (!context) throw new Error('verified v2 context missing');
  const schoolFiles = p.school(
    '20000000-0000-4000-8000-00000000000a',
    '20000000-0000-4000-8000-0000000000b1',
  );
  const bytes = schoolFiles['school-profile.signed.json'];
  const widen = schoolFiles['school-widen.signed.json'];
  const body = JSON.parse(bytes).body;
  expect(
    await new ReleaseAuthorityAdmissionStore(db.prisma).admitProfile(
      bytes,
      context,
      {
        intent_id: 'practice-admit-school',
        request_id: 'practice-admit-school-request',
        actor_ref: 'practice-owner',
      },
    ),
  ).toMatchObject({ outcome: 'ADMITTED' });
  await db.prisma
    .$executeRaw`INSERT INTO public.tenants (id) VALUES ('20000000-0000-4000-8000-00000000000a')`;
  await db.prisma
    .$executeRaw`INSERT INTO public.organizations (id) VALUES ('20000000-0000-4000-8000-0000000000b1')`;
  expect(
    await new ReleaseAuthorityControlStore(db.prisma).changeCohort(
      schoolFiles['school-cohort-change.signed.json'],
      schoolFiles['school-membership.json'],
      context,
      'practice-owner',
    ),
  ).toMatchObject({ outcome: 'COMMITTED' });
  expect(
    await new ReleaseAuthorityStore(db.prisma).transition(
      {
        target_key: p.target_key,
        manifest_digest: manifestDigest(body),
        from: 'DISABLED',
        to: 'STAGED',
        expected_row_version: 1,
        intent_id: JSON.parse(widen).body.intent_id,
        request_id: 'practice-stage-request',
        actor_ref: 'practice-owner',
        owner_receipt: widen,
      },
      context.policy,
      context.profile_contract,
    ),
  ).toMatchObject({ outcome: 'COMMITTED', state: 'STAGED' });
  const activation = JSON.parse(
    readFileSync(join(p.dir, 'baseline-widen-enable.signed.json'), 'utf8'),
  ).body;
  expect(
    verifyOwnerReceipt(
      readFileSync(join(p.dir, 'baseline-widen-enable.signed.json'), 'utf8'),
      p.policy,
      {
        target_key: p.target_key,
        manifest_digest: manifestDigest(p.baseline_body),
        from: 'STAGED',
        to: 'ENABLED',
        intent_id: activation.intent_id,
        now: new Date(),
      },
    ).ok,
  ).toBe(true);
  process.stdout.write(
    'BOOT_V2_DRIVER school_admission=ADMITTED school_transition=STAGED baseline_activation_signature=verified\n',
  );
});

it('concurrent exact receipt installations leave one ENABLED baseline and one bootstrap audit', async () => {
  const results = await Promise.all([install(), install()]);
  expect(results.every((result) => result.findings.length === 0)).toBe(true);
  expect(await db.prisma.release_authority_boot_installations.count()).toBe(1);
  expect(await db.prisma.release_authority_activations.count()).toBe(1);
  expect(
    await db.prisma.release_authority_audit.count({
      where: { action: 'BOOTSTRAP_BASELINE' },
    }),
  ).toBe(1);
});

it('a restart still refuses artifact members that differ from measured build bytes', async () => {
  expect((await install()).findings).toEqual([]);
  const before = await db.prisma.release_authority_audit.findMany();
  const file = join(p.artifact_root, 'auth/bff-web-session.controller.js');
  chmodSync(file, 0o600);
  appendFileSync(file, '\n');
  chmodSync(file, 0o444);
  expect((await install()).findings).toEqual([
    'ARTIFACT_MEMBER_DIGEST_MISMATCH:backend',
  ]);
  expect(await db.prisma.release_authority_audit.findMany()).toEqual(before);
  expect(await db.prisma.release_authority_boot_installations.count()).toBe(1);
});

it('refuses a forged baseline signature claiming the legitimate profile signer', async () => {
  write(
    join(p.dir, 'baseline-profile.json'),
    signEnvelope(p.baseline_body, [{ ...p.root, key_id: p.owner.key_id }]),
  );
  expect((await install()).findings).toEqual([
    `SIGNATURE_INVALID:${p.owner.key_id}`,
  ]);
  await unchanged();
});

it('owner show produces exact baseline, school and WIDEN bytes without signing, and refuses duplicate keys and terminal resurrection', () => {
  for (const [command, name] of [
    ['show-profile', 'baseline-profile'],
    ['show-profile', 'school-profile'],
    ['show-widen', 'school-widen'],
  ]) {
    const bodyFile = join(p.dir, `${name}.body.json`);
    const out = join(p.dir, `${name}.owner-preview.payload`);
    const result = spawnSync(
      process.execPath,
      [
        join(__dirname, '../../scripts/hosted-release-root.mjs'),
        command,
        bodyFile,
        out,
      ],
      { encoding: 'utf8' },
    );
    expect(result.status).toBe(0);
    const exact = readFileSync(join(p.dir, `${name}.payload`));
    expect(readFileSync(out)).toEqual(exact);
    expect(result.stdout).toBe(
      `${exact.toString('utf8')}\nPUBLIC_SIGNING_PAYLOAD_DIGEST=${sha256Digest(exact)}\n`,
    );
    const repeated = spawnSync(
      process.execPath,
      [
        join(__dirname, '../../scripts/hosted-release-root.mjs'),
        command,
        bodyFile,
        out,
      ],
      { encoding: 'utf8' },
    );
    expect(repeated.status).toBe(1);
    expect(repeated.stderr).toContain('EEXIST');
    expect(readFileSync(out)).toEqual(exact);
  }
  const body = JSON.parse(
    readFileSync(join(p.dir, 'school-widen.body.json'), 'utf8'),
  );
  const invalid = join(p.dir, 'invalid-public-body.json');
  writeFileSync(
    invalid,
    JSON.stringify({ ...body, from_state: 'REVOKED', to_state: 'ENABLED' }),
  );
  const refused = () =>
    spawnSync(
      process.execPath,
      [
        join(__dirname, '../../scripts/hosted-release-root.mjs'),
        'show-widen',
        invalid,
      ],
      { encoding: 'utf8' },
    );
  expect(refused().status).toBe(1);
  writeFileSync(
    invalid,
    JSON.stringify(body).replace('{', '{"schema":"duplicate",'),
  );
  expect(refused().stderr).toContain('HOSTED_SIGNING_BODY_DUPLICATE_KEY');
  expect(refused().status).toBe(1);
});
