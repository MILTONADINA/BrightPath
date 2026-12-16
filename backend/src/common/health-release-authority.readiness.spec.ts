/**
 * RELEASE-AUTH-AC-005 readiness (ADR-007 §2, INV-AUTHZ-028): GET
 * /health/detailed reports the release authority this deployment actually
 * installed instead of the previous constant. The boot loader is run again
 * read-only against the protected inputs, so readiness is 'up' only for a
 * fully installed authority and names the unavailable TCB component
 * otherwise. Every key is a disposable in-memory Ed25519 key and every input
 * is a throwaway temp file; nothing here installs, admits or widens anything.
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
import { dirname, extname, join, resolve } from 'node:path';
import type { Response } from 'express';
import { response as expressResponse } from 'express';
import { HealthController } from './health.controller';
import { cronAuthenticationHealth } from './cron-authentication-health.helper';
import {
  measureReleaseAuthorityInstallation,
  RELEASE_AUTHORITY_NOT_ENFORCED,
  TCB_COMPONENT_UNAVAILABLE,
} from './health-release-authority.helper';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from '../release-authority/boot-installation-receipt.helper';
import {
  BUILD_CATALOGUE_PATH,
  TCB_MODULES,
  measureModules,
} from '../release-authority/production-boot-probe.helper';
import { readBuildCatalogue } from '../release-authority/build-artifact-identity.helper';
import {
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_TCB,
  type ReleaseAuthorityTcbComponent,
} from '../release-authority/release-authority.types';

const dir = mkdtempSync(join(tmpdir(), 'bp-health-readiness-'));
const EXT = extname(__filename);
const LIVE = resolve(__dirname, '..', 'release-authority');
const owner = testSigner('disposable-owner');
const root = testSigner('test-recovery-root');
const TARGET_KEY = 'self-hosted:test-instance-1:local-test';
const PROVENANCE = 'disposable reviewed source/build receipt';
const TIMEOUT = 30_000;

function must<T>(value: T | null): T {
  if (value === null) throw new Error('unmeasured fixture');
  return value;
}

const CATALOGUE = (() => {
  const read = readBuildCatalogue(BUILD_CATALOGUE_PATH);
  if (!read.ok) throw new Error(read.findings.join());
  return read.catalogue;
})();

let seq = 0;
function file(text: string): string {
  seq += 1;
  const path = join(dir, `f${seq}.json`);
  writeFileSync(path, text);
  // A protected installation input is read-only; a writable one is refused.
  chmodSync(path, 0o444);
  return path;
}

/**
 * A copy of every measured module, laid out exactly as the probe reads it:
 * `release-authority/` beside `common/`. The returned directory is the probe's
 * `moduleDir`, so one component can be corrupted or removed without touching
 * the checkout. `after` receives that directory and edits it.
 */
function moduleTree(after?: (moduleDir: string) => void): string {
  const tree = mkdtempSync(join(dir, 'tree-'));
  const authority = join(tree, 'release-authority');
  mkdirSync(join(tree, 'common'), { recursive: true });
  mkdirSync(authority, { recursive: true });
  for (const name of new Set(Object.values(TCB_MODULES).flat())) {
    const target = treePath(authority, name);
    // Amendment 6 measures nested refusal helpers and the literal catalogue too.
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(LIVE, `${name}${EXT}`), target);
  }
  after?.(authority);
  return authority;
}

/** The probe reads a TCB module name relative to the release-authority dir. */
function treePath(moduleDir: string, name: string): string {
  return name.startsWith('../')
    ? join(moduleDir, '..', `${name.slice(3)}${EXT}`)
    : join(moduleDir, `${name}${EXT}`);
}

const PRISTINE = moduleTree();
const VERIFIER = must(measureModules(PRISTINE, TCB_MODULES.MANIFEST_VERIFIER));
const TCB_DIGESTS = RELEASE_AUTHORITY_TCB.map((component) => ({
  component,
  digest: must(measureModules(PRISTINE, TCB_MODULES[component])),
}));

/** The disposable protected installation this deployment boots from. */
function world() {
  const policy = testPolicy(
    [
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
      { signer: root, roles: ['RECOVERY_ROOT'] },
    ],
    { verifier_digest: VERIFIER, tcb_components: TCB_DIGESTS },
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
  const manifest = signEnvelope(
    testArtifactBody({
      catalogue_digest: CATALOGUE.digest,
      provenance_digest: sha256Digest(PROVENANCE),
    }),
    [owner],
  );
  const env: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    CRON_SECRET: 'disposable-readiness-cron-placeholder',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: file(policyBytes),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: policyDigest,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: file(receipt),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest(receipt),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: root.key_id,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: root.publicKeyB64,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file(PROVENANCE),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(manifest),
  };
  return { env, receipt };
}

interface Row {
  target_key: string;
  anti_rollback_version: bigint;
  idempotency_key: string;
  receipt_digest: string;
}

/** The durable record exactly as the boot installation store left it. */
function recordedRow(receipt: string): Row {
  return {
    target_key: TARGET_KEY,
    anti_rollback_version: 1n,
    idempotency_key: 'boot-install-v1',
    receipt_digest: sha256Digest(receipt),
  };
}

/**
 * The only two Prisma capabilities readiness may use, plus the clock. There is
 * deliberately no `create`: a readiness probe that could write is a readiness
 * probe that could install.
 */
function db(rows: Row[] = []) {
  const findUnique = jest.fn(
    async ({ where }: { where: { idempotency_key: string } }) =>
      rows.find((row) => row.idempotency_key === where.idempotency_key) ?? null,
  );
  const findFirst = jest.fn(
    async ({ where }: { where: { target_key: string } }) =>
      rows
        .filter((row) => row.target_key === where.target_key)
        .sort((a, b) =>
          a.anti_rollback_version > b.anti_rollback_version ? -1 : 1,
        )[0] ?? null,
  );
  const $queryRaw = jest.fn(async () => [{ '?column?': 1, now: new Date() }]);
  return {
    prisma: {
      $queryRaw,
      release_authority_boot_installations: { findUnique, findFirst },
    },
    findUnique,
    findFirst,
  };
}

function restore(saved: NodeJS.ProcessEnv): void {
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, saved);
}

function makeRes(): Response & { status: jest.Mock } {
  // A real Express response prototype, so no cast is needed; only status() is observed.
  const status = jest.fn();
  const res: Response & { status: jest.Mock } = Object.assign(
    Object.create(expressResponse),
    { status },
  );
  status.mockReturnValue(res);
  return res;
}

describe('RELEASE-AUTH-AC-005 readiness reports the installed release authority', () => {
  const saved = { ...process.env };
  afterAll(() => restore(saved));

  it('reports the fully installed authority as ready and keeps HTTP 200', async () => {
    const { env, receipt } = world();
    const { prisma } = db([recordedRow(receipt)]);
    Object.assign(process.env, env);
    const controller = new HealthController(
      prisma as never,
      {
        isAvailable: () => true,
      } as never,
      cronAuthenticationHealth,
    );
    const res = makeRes();
    try {
      const body = await controller.getDetailedHealth(res);
      expect(body.checks.releaseAuthority).toEqual({ status: 'up' });
      expect(body.status).toBe('healthy');
      expect(res.status).not.toHaveBeenCalled();
    } finally {
      restore(saved);
    }
  });

  it('reports a restricted runtime that installed nothing as down with the verifier code', async () => {
    const { prisma } = db();
    process.env.NODE_ENV = 'production';
    const controller = new HealthController(
      prisma as never,
      {
        isAvailable: () => true,
      } as never,
      cronAuthenticationHealth,
    );
    const res = makeRes();
    try {
      const body = await controller.getDetailedHealth(res);
      expect(body.checks.releaseAuthority).toEqual({
        status: 'down',
        finding: 'BOOT_POLICY_NOT_INSTALLED',
      });
      expect(body.status).toBe('degraded');
      expect(res.status).toHaveBeenCalledWith(503);
    } finally {
      restore(saved);
    }
  });

  it('a runtime that enforces no release authority reports no installation and stays ready', async () => {
    const { prisma } = db();
    await expect(
      measureReleaseAuthorityInstallation(prisma as never, {
        NODE_ENV: 'test',
      }),
    ).resolves.toEqual({
      installed: false,
      finding: RELEASE_AUTHORITY_NOT_ENFORCED,
    });
  });

  it('a receipt that verified but was never durably recorded is not installed', async () => {
    const { env } = world();
    const { prisma, findFirst } = db();
    await expect(
      measureReleaseAuthorityInstallation(prisma as never, env),
    ).resolves.toEqual({
      installed: false,
      finding: 'BOOT_RECEIPT_INSTALLATION_UNRECORDED',
    });
    // The verified candidate reached the durable lookup; nothing was written.
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { target_key: TARGET_KEY } }),
    );
  });

  const corrupt = (component: ReleaseAuthorityTcbComponent) => {
    const [moduleName] = TCB_MODULES[component];
    return moduleTree((moduleDir) => {
      const target = treePath(moduleDir, moduleName);
      writeFileSync(target, `${readFileSync(target, 'utf8')}\n// altered\n`);
    });
  };

  it.each([...RELEASE_AUTHORITY_TCB])(
    'a corrupted %s module reports down and names the component',
    async (component) => {
      const { env } = world();
      await expect(
        measureReleaseAuthorityInstallation(db().prisma as never, env, {
          moduleDir: corrupt(component),
        }),
      ).resolves.toEqual({
        installed: false,
        finding: `${TCB_COMPONENT_UNAVAILABLE}:${component}`,
      });
    },
    TIMEOUT,
  );

  it(
    'a component module that is absent reports the same readiness code',
    async () => {
      const component = 'FENCE_READER_OPERATION_GATE';
      const [moduleName] = TCB_MODULES[component];
      const moduleDir = moduleTree((tree) => {
        unlinkSync(treePath(tree, moduleName));
      });
      const { env } = world();
      await expect(
        measureReleaseAuthorityInstallation(db().prisma as never, env, {
          moduleDir,
        }),
      ).resolves.toEqual({
        installed: false,
        finding: `${TCB_COMPONENT_UNAVAILABLE}:${component}`,
      });
    },
    TIMEOUT,
  );
});
