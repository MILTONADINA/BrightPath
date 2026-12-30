/**
 * RELEASE-AUTH-AC-012 production boot wiring (ADR-007 §2/§3, D-AC12-4/5).
 * The production probe measures the running build (module bytes, operation
 * catalogue, protected build-provenance file, database clock) and the
 * RELEASE_AUTHORITY_BOOT factory installs only a fully verified, recorded
 * receipt whose admitted artifact manifest binds the computed catalogue
 * digest. Every key is a disposable in-memory Ed25519 key; every input file
 * is a throwaway temp file. Production stays UNINSTALLED in this repo.
 */
import { mkdtempSync } from '../../test/temp-root';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from './boot-installation-receipt.helper';
import {
  OPERATION_CATALOGUE_SCHEMA,
  readAdmittedArtifactManifest,
  readBuildCatalogue,
} from './build-artifact-identity.helper';
import { manifestDigest } from './manifest-admission.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import {
  BUILD_CATALOGUE_PATH,
  TCB_MODULES,
  createProductionBootProbe,
  measureClockSkew,
  measureModules,
  type ProductionProbeOptions,
} from './production-boot-probe.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  bootLogLine,
  bootReleaseAuthority,
} from './release-authority-boot.provider';
import {
  ReleaseAuthorityBootInstallationStore,
  type BootInstallationRow,
} from './release-authority-boot-installation.service';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import { RELEASE_AUTHORITY_BOOT } from './release-authority-gate.helper';
import { ReleaseAuthorityModule } from './release-authority.module';
import {
  RELEASE_AUTHORITY_TCB,
  type ArtifactManifestBody,
} from './release-authority.types';
import {
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const dir = mkdtempSync(join(tmpdir(), 'bp-boot-wiring-'));
const owner = testSigner('disposable-owner');
const root = testSigner('test-recovery-root');
const TARGET_KEY = 'self-hosted:test-instance-1:local-test';
const PROVENANCE = 'disposable reviewed source/build receipt';
const EXT = extname(__filename);
let seq = 0;

function must<T>(value: T | null): T {
  if (value === null) throw new Error('unmeasured fixture');
  return value;
}
const CATALOGUE = (() => {
  const read = readBuildCatalogue(BUILD_CATALOGUE_PATH);
  if (!read.ok) throw new Error(read.findings.join());
  return read.catalogue;
})();

function file(text: string, mode = 0o444): string {
  seq += 1;
  const path = join(dir, `f${seq}.json`);
  writeFileSync(path, text);
  chmodSync(path, mode);
  return path;
}

interface WorldCase {
  manifest?: Partial<ArtifactManifestBody>;
  manifestBytes?: (body: ArtifactManifestBody) => string;
  env?: Record<string, string | undefined>;
}
function world(c: WorldCase = {}) {
  const policy = testPolicy(
    [
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
      { signer: root, roles: ['RECOVERY_ROOT'] },
    ],
    {
      verifier_digest: must(
        measureModules(__dirname, TCB_MODULES.MANIFEST_VERIFIER),
      ),
      tcb_components: RELEASE_AUTHORITY_TCB.map((component) => ({
        component,
        digest: must(measureModules(__dirname, TCB_MODULES[component])),
      })),
    },
  );
  const policyBytes = JSON.stringify(policy);
  const policyDigest = sha256Digest(policyBytes);
  const receipt = signEnvelope(
    {
      schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
      boot_policy_digest: policyDigest,
      verifier_digest: policy.verifier_digest,
      build_provenance_digest: sha256Digest(PROVENANCE),
      target_key: TARGET_KEY,
      root_key_id: root.key_id,
      owner_ref: 'owner-person-1',
      issued_at: '2026-01-01T00:00:00.000Z',
      anti_rollback_version: 1,
      idempotency_key: 'boot-install-v1',
    },
    [root],
  );
  const manifest = testArtifactBody({
    catalogue_digest: CATALOGUE.digest,
    provenance_digest: sha256Digest(PROVENANCE),
    ...c.manifest,
  });
  const manifestBytes = (c.manifestBytes ?? ((b) => signEnvelope(b, [owner])))(
    manifest,
  );
  const env: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: file(policyBytes),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: policyDigest,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: file(receipt),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest(receipt),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: root.key_id,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: root.publicKeyB64,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file(PROVENANCE),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(manifestBytes),
    ...c.env,
  };
  return { env, policy, policyBytes, policyDigest, manifest };
}

function fakeStore() {
  const rows: BootInstallationRow[] = [];
  const tx = {
    release_authority_boot_installations: {
      findUnique: async ({ where }: { where: { idempotency_key: string } }) =>
        rows.find((r) => r.idempotency_key === where.idempotency_key) ?? null,
      findFirst: async () => rows[rows.length - 1] ?? null,
      create: async ({ data }: { data: BootInstallationRow }) =>
        rows.push(data),
    },
  };
  const $transaction = jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
    fn(tx),
  );
  return {
    store: new ReleaseAuthorityBootInstallationStore({ $transaction } as never),
    rows,
    $transaction,
  };
}

const dbClock = (read: () => unknown = () => new Date()) => ({
  $queryRaw: jest.fn(async () => [{ now: read() }]),
});

async function boot(
  env: Record<string, string | undefined>,
  options: ProductionProbeOptions = {},
  prisma = dbClock(),
) {
  const { store, rows, $transaction } = fakeStore();
  const probe = await createProductionBootProbe(env, prisma as never, options);
  const result = await installProductionBoot(env, probe, store);
  return { ...result, rows, $transaction };
}
async function refusal(
  env: Record<string, string | undefined>,
  options: ProductionProbeOptions = {},
  prisma = dbClock(),
) {
  const result = await boot(env, options, prisma);
  expect(result.source.policy_bytes).toBeNull();
  expect(result.source.catalogue).toBeNull();
  expect(result.$transaction).not.toHaveBeenCalled();
  return result.findings;
}

/** A copy of every measured module under a temp tree, optionally altered. */
function moduleTree(alter: (root: string) => void = () => undefined): string {
  const tree = mkdtempSync(join(dir, 'modules-'));
  const target = join(tree, 'release-authority');
  for (const name of new Set(Object.values(TCB_MODULES).flat())) {
    const to = join(target, `${name}${EXT}`);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(__dirname, `${name}${EXT}`), to);
  }
  alter(target);
  return target;
}

describe('RELEASE-AUTH-AC-012 production boot wiring (disposable keys only)', () => {
  it('a fully verified receipt with the measured build identity installs the boot source', async () => {
    const { env, policyBytes, policyDigest, manifest } = world();
    const { store, rows } = fakeStore();
    const source = await bootReleaseAuthority(dbClock() as never, store, env);
    expect(source).toMatchObject({
      policy_bytes: policyBytes,
      anchor_digest: policyDigest,
      artifact_manifest_digest: manifestDigest(manifest),
      target: TEST_TARGET,
    });
    expect(source.catalogue?.digest).toBe(CATALOGUE.digest);
    expect(source.catalogue?.ids.has('backend:GET /api/v1/health')).toBe(true);
    expect(source.observation?.build_provenance_digest).toBe(
      sha256Digest(PROVENANCE),
    );
    expect(rows).toEqual([
      expect.objectContaining({
        target_key: TARGET_KEY,
        boot_policy_digest: policyDigest,
      }),
    ]);
  });

  it('an installed boot logs which stack booted, and an uninstalled one logs only its first finding code', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    try {
      const { env } = world();
      const { store } = fakeStore();
      await bootReleaseAuthority(dbClock() as never, store, env);
      expect(log.mock.calls.map((c) => String(c[0]))).toEqual([
        'release_authority_boot_installed{stack=production}',
      ]);
    } finally {
      log.mockRestore();
    }
    // The line itself: finding code only (nothing after the colon), and the
    // practice namespace named only for the exact marker value.
    expect(bootLogLine(['BOOT_POLICY_DIGEST_MISMATCH: /secret/path'], {})).toBe(
      'release_authority_boot_uninstalled{finding=BOOT_POLICY_DIGEST_MISMATCH}',
    );
    const marker = 'BRIGHTPATH_RELEASE_PRACTICE_STACK';
    expect(
      bootLogLine([], { [marker]: 'practice-evidence-only-never-ac-012' }),
    ).toBe(
      'release_authority_boot_installed{stack=practice,evidence_only=true}',
    );
    expect(bootLogLine([], { [marker]: 'practice' })).toBe(
      'release_authority_boot_installed{stack=production}',
    );
    expect(bootLogLine([], {})).toBe(
      'release_authority_boot_installed{stack=production}',
    );
  });

  it('the module factory wires the probe and the durable store into RELEASE_AUTHORITY_BOOT', async () => {
    const { env, policyDigest } = world();
    const saved = { ...process.env };
    Object.assign(process.env, env);
    const tx = {
      release_authority_boot_installations: {
        findUnique: async () => null,
        findFirst: async () => null,
        create: jest.fn(),
      },
    };
    try {
      const moduleRef = await Test.createTestingModule({
        imports: [ReleaseAuthorityModule],
      })
        .overrideProvider(PrismaService)
        .useValue({
          ...dbClock(),
          $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) =>
            fn(tx),
          ),
        })
        .compile();
      expect(moduleRef.get(RELEASE_AUTHORITY_BOOT)).toMatchObject({
        anchor_digest: policyDigest,
      });
      expect(
        tx.release_authority_boot_installations.create,
      ).toHaveBeenCalledTimes(1);
      await moduleRef.close();
    } finally {
      for (const key of Object.keys(env)) delete process.env[key];
      Object.assign(process.env, saved);
    }
  });

  it('with nothing installed the database clock is never read and the source stays uninstalled', async () => {
    const prisma = dbClock();
    const { store } = fakeStore();
    const source = await bootReleaseAuthority(prisma as never, store, {
      NODE_ENV: 'production',
    });
    expect(source).toMatchObject({
      policy_bytes: null,
      catalogue: null,
      artifact_manifest_digest: null,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  describe('operation catalogue: computed from the build, never configured', () => {
    it('a missing catalogue refuses BOOT_CATALOGUE_UNREADABLE', async () => {
      expect(
        await refusal(world().env, { cataloguePath: join(dir, 'absent.json') }),
      ).toEqual(['BOOT_CATALOGUE_UNREADABLE']);
    });
    const ops = [{ id: 'backend:GET /api/v1/health' }];
    it.each([
      ['unparseable', '{'],
      [
        'duplicate key',
        // The last duplicate is a valid catalogue, so only the guard refuses it.
        `{"schema":"x","schema":"${OPERATION_CATALOGUE_SCHEMA}","digest":"${sha256Digest(canonicalJson(ops))}","operations":${JSON.stringify(ops)}}`,
      ],
      [
        'wrong schema',
        JSON.stringify({
          schema: 'other',
          digest: sha256Digest(canonicalJson(ops)),
          operations: ops,
        }),
      ],
      [
        'malformed digest',
        JSON.stringify({
          schema: OPERATION_CATALOGUE_SCHEMA,
          digest: 'latest',
          operations: ops,
        }),
      ],
      [
        'operations not a list',
        JSON.stringify({
          schema: OPERATION_CATALOGUE_SCHEMA,
          digest: sha256Digest('{}'),
          operations: {},
        }),
      ],
      [
        'operation without id',
        JSON.stringify({
          schema: OPERATION_CATALOGUE_SCHEMA,
          digest: sha256Digest(canonicalJson([{}])),
          operations: [{}],
        }),
      ],
      [
        'duplicate operation id',
        JSON.stringify({
          schema: OPERATION_CATALOGUE_SCHEMA,
          digest: sha256Digest(canonicalJson([...ops, ...ops])),
          operations: [...ops, ...ops],
        }),
      ],
    ])('a %s catalogue refuses BOOT_CATALOGUE_INVALID', async (_name, text) => {
      expect(await refusal(world().env, { cataloguePath: file(text) })).toEqual(
        ['BOOT_CATALOGUE_INVALID'],
      );
    });
    it('operations that do not hash to the declared digest refuse BOOT_CATALOGUE_DIGEST_MISMATCH', async () => {
      const text = JSON.stringify({
        schema: OPERATION_CATALOGUE_SCHEMA,
        digest: CATALOGUE.digest,
        operations: ops,
      });
      expect(await refusal(world().env, { cataloguePath: file(text) })).toEqual(
        ['BOOT_CATALOGUE_DIGEST_MISMATCH'],
      );
    });
  });

  describe('protected build-provenance file (D-AC12-4)', () => {
    it.each([
      [undefined, 'BOOT_BUILD_PROVENANCE_MISSING'],
      ['provenance.txt', 'BOOT_BUILD_PROVENANCE_INSTALLATION_INVALID'],
      ['', 'BOOT_BUILD_PROVENANCE_INSTALLATION_INVALID'],
      [join(dir, 'absent-provenance'), 'BOOT_BUILD_PROVENANCE_UNREADABLE'],
    ])('input %p refuses %s', async (path, finding) => {
      expect(
        await refusal(
          world({ env: { BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: path } })
            .env,
        ),
      ).toEqual([finding]);
    });
    it('a provenance file the process can write refuses BOOT_BUILD_PROVENANCE_WRITABLE', async () => {
      const env = world({
        env: {
          BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file(PROVENANCE, 0o644),
        },
      }).env;
      expect(await refusal(env)).toEqual(['BOOT_BUILD_PROVENANCE_WRITABLE']);
    });
    it('a different running build refuses BOOT_RECEIPT_PROVENANCE_MISMATCH', async () => {
      const env = world({
        env: {
          BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file('another build'),
        },
      }).env;
      expect(await refusal(env)).toEqual(['BOOT_RECEIPT_PROVENANCE_MISMATCH']);
    });
  });

  describe('verifier and TCB module measurement', () => {
    it('an absent verifier module refuses BOOT_VERIFIER_UNMEASURED', async () => {
      expect(
        await refusal(world().env, {
          moduleDir: mkdtempSync(join(dir, 'empty-')),
        }),
      ).toEqual(['BOOT_VERIFIER_UNMEASURED']);
    });
    it('an altered gate module refuses TCB_COMPONENT_CORRUPTED', async () => {
      const tree = moduleTree((t) =>
        writeFileSync(
          join(t, `release-authority-gate.service${EXT}`),
          '// substituted',
        ),
      );
      expect(await refusal(world().env, { moduleDir: tree })).toEqual([
        'TCB_COMPONENT_CORRUPTED:FENCE_READER_OPERATION_GATE',
      ]);
    });
    it('an absent readiness probe module refuses TCB_COMPONENT_MISSING', async () => {
      const tree = moduleTree((t) =>
        unlinkSync(join(t, '..', 'common', `health.controller${EXT}`)),
      );
      expect(await refusal(world().env, { moduleDir: tree })).toEqual([
        'TCB_COMPONENT_MISSING:LIVENESS_READINESS_PROBES',
      ]);
    });
    it('an empty module list measures nothing', () => {
      expect(measureModules(__dirname, [])).toBeNull();
    });
  });

  describe('authoritative clock (database now())', () => {
    it('an unreadable database clock refuses CLOCK_UNAVAILABLE', async () => {
      const prisma = {
        $queryRaw: jest.fn(async () => {
          throw new Error('db down');
        }),
      };
      expect(await refusal(world().env, {}, prisma as never)).toEqual([
        'CLOCK_UNAVAILABLE',
      ]);
    });
    it('a non-timestamp clock reading is unreadable', async () => {
      expect(await measureClockSkew(dbClock(() => 'noon') as never)).toBeNull();
    });
    it('a non-timestamp clock reading refuses CLOCK_UNAVAILABLE', async () => {
      expect(
        await refusal(
          world().env,
          {},
          dbClock(() => 'noon'),
        ),
      ).toEqual(['CLOCK_UNAVAILABLE']);
    });
    it('a skewed database clock refuses CLOCK_SKEW_EXCEEDED', async () => {
      expect(
        await refusal(
          world().env,
          {},
          dbClock(() => new Date(Date.now() + 3_600_000)),
        ),
      ).toEqual(['CLOCK_SKEW_EXCEEDED']);
    });
    it('the skew is widened by half the round trip', async () => {
      const ticks = [1_000, 1_100];
      expect(
        await measureClockSkew(dbClock(() => new Date(1_050)) as never, () =>
          must(ticks.shift() ?? null),
        ),
      ).toBe(50);
    });
    it('a local clock that runs backwards is unreadable', async () => {
      const ticks = [1_100, 1_000];
      expect(
        await measureClockSkew(dbClock(() => new Date(1_050)) as never, () =>
          must(ticks.shift() ?? null),
        ),
      ).toBeNull();
    });
  });

  describe('admitted artifact manifest at its single configured read-only path', () => {
    it.each([
      [undefined, 'BOOT_ARTIFACT_MANIFEST_MISSING'],
      ['artifact.json', 'BOOT_ARTIFACT_MANIFEST_INSTALLATION_INVALID'],
      [join(dir, 'absent-artifact.json'), 'BOOT_ARTIFACT_MANIFEST_UNREADABLE'],
    ])('input %p refuses %s', async (path, finding) => {
      expect(
        await refusal(
          world({ env: { BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: path } })
            .env,
        ),
      ).toEqual([finding]);
    });
    it('a manifest the process can write refuses BOOT_ARTIFACT_MANIFEST_WRITABLE', async () => {
      const bytes = signEnvelope(world().manifest, [owner]);
      const env = world({
        env: {
          BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(bytes, 0o644),
        },
      }).env;
      expect(await refusal(env)).toEqual(['BOOT_ARTIFACT_MANIFEST_WRITABLE']);
    });
    it.each([
      ['unparseable', () => '{'],
      [
        'wrong schema',
        (b: ArtifactManifestBody) =>
          signEnvelope(
            { ...b, schema: 'brightpath.release-profile-manifest.v1' },
            [owner],
          ),
      ],
      [
        'malformed body',
        (b: ArtifactManifestBody) =>
          signEnvelope({ ...b, members: 'all' } as never, [owner]),
      ],
    ])(
      'an %s manifest refuses BOOT_ARTIFACT_MANIFEST_INVALID',
      async (_name, bytes) => {
        expect(await refusal(world({ manifestBytes: bytes }).env)).toEqual([
          'BOOT_ARTIFACT_MANIFEST_INVALID',
        ]);
      },
    );
    it('a manifest for another catalogue refuses BOOT_ARTIFACT_MANIFEST_CATALOGUE_MISMATCH', async () => {
      expect(
        await refusal(
          world({
            manifest: { catalogue_digest: sha256Digest('older catalogue') },
          }).env,
        ),
      ).toEqual(['BOOT_ARTIFACT_MANIFEST_CATALOGUE_MISMATCH']);
    });
    it('a manifest for another target refuses BOOT_ARTIFACT_MANIFEST_WRONG_TARGET', async () => {
      const manifest = {
        target: { ...TEST_TARGET, instance_id: 'other-instance' },
      };
      expect(await refusal(world({ manifest }).env)).toEqual([
        'BOOT_ARTIFACT_MANIFEST_WRONG_TARGET',
      ]);
    });
    it('a manifest for another build refuses BOOT_ARTIFACT_MANIFEST_PROVENANCE_MISMATCH', async () => {
      expect(
        await refusal(
          world({
            manifest: { provenance_digest: sha256Digest('other build') },
          }).env,
        ),
      ).toEqual(['BOOT_ARTIFACT_MANIFEST_PROVENANCE_MISMATCH']);
    });
    it('a manifest not signed by an ARTIFACT_SIGNER refuses BOOT_ARTIFACT_MANIFEST_SIGNATURE_INVALID', async () => {
      expect(
        await refusal(
          world({ manifestBytes: (b) => signEnvelope(b, [root]) }).env,
        ),
      ).toEqual(['BOOT_ARTIFACT_MANIFEST_SIGNATURE_INVALID']);
    });
    it('an unknown target or unobserved provenance never binds a manifest', () => {
      const { env, policy } = world();
      const ctx = {
        policy,
        catalogue_digest: CATALOGUE.digest,
        target: TEST_TARGET,
        build_provenance_digest: sha256Digest(PROVENANCE),
      };
      const path = env.BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE;
      expect(readAdmittedArtifactManifest(path, ctx).ok).toBe(true);
      expect(
        readAdmittedArtifactManifest(path, { ...ctx, target: null }),
      ).toEqual({
        ok: false,
        findings: ['BOOT_ARTIFACT_MANIFEST_WRONG_TARGET'],
      });
      expect(
        readAdmittedArtifactManifest(path, {
          ...ctx,
          build_provenance_digest: null,
        }),
      ).toEqual({
        ok: false,
        findings: ['BOOT_ARTIFACT_MANIFEST_PROVENANCE_MISMATCH'],
      });
    });
  });

  describe('build identity is only what this probe measured', () => {
    it('build identity before any observation refuses PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE', async () => {
      const { env, policy } = world();
      const probe = await createProductionBootProbe(env, dbClock() as never);
      expect(probe.buildIdentity(policy, {} as never)).toEqual({
        ok: false,
        findings: ['PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE'],
      });
    });
    it('a faulted build-identity measurement refuses PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE without recording', async () => {
      const { env } = world();
      const { store, $transaction } = fakeStore();
      const probe = await createProductionBootProbe(env, dbClock() as never);
      const faulted = {
        observe: () => probe.observe(),
        buildIdentity: () => {
          throw new Error('io');
        },
      };
      const result = await installProductionBoot(env, faulted, store);
      expect(result.findings).toEqual([
        'PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE',
      ]);
      expect($transaction).not.toHaveBeenCalled();
    });
    it('the shipped catalogue still hashes to its declared digest', () => {
      expect(
        JSON.parse(readFileSync(BUILD_CATALOGUE_PATH, 'utf8')).digest,
      ).toBe(CATALOGUE.digest);
    });
  });
});
