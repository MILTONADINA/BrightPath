/**
 * Practice release root (deploy/selfhost/practice/gen-practice-release-root.mjs):
 * the generator's production-FORMAT output boots the real production loader
 * only on a stack explicitly marked as practice. A backend that is not marked,
 * runs under a real environment name or on Vercel, or is offered a tampered
 * policy, a receipt signed by another throwaway root or a refused profile
 * variant, installs or serves nothing. Throwaway keys exist only inside the
 * generator process; no file it writes holds private material. Evidence that
 * never satisfies RELEASE-AUTH-AC-012 (ADR-007 BR-16, TRUST-R2 item 4).
 */
import { mkdtempSync, ownResponseArtifact } from '../../test/temp-root';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  manifestDigest,
  storedProfileStillTrusted,
} from './manifest-admission.helper';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from './practice-release-stack.helper';
import {
  inspectProductionBoot,
  installProductionBoot,
} from './production-boot-policy.loader';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type {
  BootPolicy,
  ProfileManifestBody,
} from './release-authority.types';
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';

const BACKEND = resolve(__dirname, '..', '..');
const GENERATOR = resolve(
  BACKEND,
  '..',
  'deploy',
  'selfhost',
  'practice',
  'gen-practice-release-root.mjs',
);
const TENANT = '20000000-0000-4000-8000-00000000000a';
const SCHOOL = '20000000-0000-4000-8000-0000000000b1';
const OMIT = 'publication.grade.history.read';
const out = join(mkdtempSync(join(tmpdir(), 'bp-practice-root-')), 'root');

const PROOF_SCRIPT = join(
  BACKEND,
  'scripts',
  'pre-principal-response-proof.mjs',
);

function generate(output: string, extra: string[] = []) {
  return spawnSync(
    process.execPath,
    [
      '-r',
      'ts-node/register/transpile-only',
      GENERATOR,
      '--backend',
      join(BACKEND, 'src'),
      '--out',
      output,
      '--instance',
      'practice-host-1',
      '--environment',
      'practice-local',
      '--tenant',
      TENANT,
      '--school',
      SCHOOL,
      '--omit',
      OMIT,
      ...extra,
    ],
    {
      cwd: BACKEND,
      encoding: 'utf8',
      env: { ...process.env, TS_NODE_PROJECT: join(BACKEND, 'tsconfig.json') },
    },
  );
}

const read = (name: string) => readFileSync(join(out, name), 'utf8');
let practiceEnv: Record<string, string> = {};

function bootEnv(overrides: Record<string, string | undefined> = {}) {
  const env: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: practiceEnv.PRACTICE_INSTANCE_ID,
    BRIGHTPATH_RELEASE_ENVIRONMENT: practiceEnv.PRACTICE_RELEASE_ENVIRONMENT,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(out, 'boot-policy.json'),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST:
      practiceEnv.PRACTICE_BOOT_POLICY_DIGEST,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: join(out, 'boot-receipt.json'),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST:
      practiceEnv.PRACTICE_BOOT_RECEIPT_DIGEST,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID:
      practiceEnv.PRACTICE_BOOT_ROOT_KEY_ID,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY:
      practiceEnv.PRACTICE_BOOT_ROOT_PUBLIC_KEY,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: join(
      out,
      'build-provenance.txt',
    ),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: join(
      out,
      'artifact-manifest.json',
    ),
    [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
    ...overrides,
  };
  return Object.fromEntries(
    Object.entries(env).filter(([, v]) => v !== undefined),
  ) as Record<string, string>;
}

const prisma = { $queryRaw: async () => [{ now: new Date() }] };

async function inspect(env: Record<string, string>) {
  const probe = await createProductionBootProbe(env, prisma as never);
  return inspectProductionBoot(env, probe).findings;
}

describe('practice release root: production format, refused unless the stack is marked practice', () => {
  beforeAll(() => {
    const run = generate(out);
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    practiceEnv = Object.fromEntries(
      read('practice.env')
        .trim()
        .split('\n')
        .map((line) => {
          const at = line.indexOf('=');
          return [line.slice(0, at), line.slice(at + 2, -1)];
        }),
    );
  }, 120_000);

  it('writes no private key material and pins a practice-only target', () => {
    for (const name of readdirSync(out))
      expect(read(name)).not.toMatch(/PRIVATE KEY|privateKey|"d":/);
    expect(practiceEnv.PRACTICE_TARGET_KEY).toBe(
      'self-hosted:practice-host-1:practice-local',
    );
    const policy = JSON.parse(read('boot-policy.json')) as BootPolicy;
    expect(policy.keys.every((k) => k.key_id.startsWith('practice-'))).toBe(
      true,
    );
    expect(sha256Digest(read('boot-policy.json'))).toBe(
      practiceEnv.PRACTICE_BOOT_POLICY_DIGEST,
    );
  });

  it('ADR-007 D-CP-4: the installed root key also holds the role the widening quorum names, so a WIDEN receipt can be signed at all', () => {
    const policy = JSON.parse(read('boot-policy.json')) as BootPolicy;
    // The exact narrowing authorizeTransition applies, then the exact role
    // quorumFindings requires of the signer.
    const widenRole = policy.quorum.APPROVE_WIDENING.role;
    const rootClass = policy.keys.filter((key) =>
      key.roles.includes('RECOVERY_ROOT'),
    );
    expect(rootClass.map((key) => key.key_id)).toEqual([policy.recovery_root]);
    expect(rootClass.every((key) => key.roles.includes(widenRole))).toBe(true);
    // The online owner key never gains the root class.
    const online = policy.keys.filter(
      (key) => key.key_id !== policy.recovery_root,
    );
    expect(online.some((key) => key.roles.includes('RECOVERY_ROOT'))).toBe(
      false,
    );
  });

  it('a marked practice stack verifies every input (only the durable record is left)', async () => {
    expect(await inspect(bootEnv())).toEqual([
      'BOOT_RECEIPT_INSTALLATION_UNRECORDED',
    ]);
    const env = bootEnv();
    const probe = await createProductionBootProbe(env, prisma as never);
    const installed = await installProductionBoot(env, probe, {
      record: async () => ({ ok: true, replay: false }),
    });
    expect(installed.findings).toEqual([]);
    expect(installed.source.policy_bytes).toBe(read('boot-policy.json'));
  });

  it('a backend NOT marked as practice refuses the generated root', async () => {
    expect(
      await inspect(bootEnv({ [PRACTICE_STACK_MARKER]: undefined })),
    ).toEqual(['PRACTICE_STACK_NOT_MARKED']);
    const env = bootEnv({ [PRACTICE_STACK_MARKER]: undefined });
    const probe = await createProductionBootProbe(env, prisma as never);
    const recorded: unknown[] = [];
    const refused = await installProductionBoot(env, probe, {
      record: async (candidate) => {
        recorded.push(candidate);
        return { ok: true, replay: false };
      },
    });
    expect(refused.findings).toEqual(['PRACTICE_STACK_NOT_MARKED']);
    expect(refused.source.policy_bytes).toBeNull();
    expect(recorded).toEqual([]);
  });

  it('a real environment name, with or without the marker, binds no target', async () => {
    for (const marker of [PRACTICE_STACK_MARKER_VALUE, undefined]) {
      expect(
        await inspect(
          bootEnv({
            BRIGHTPATH_RELEASE_ENVIRONMENT: 'production',
            [PRACTICE_STACK_MARKER]: marker,
          }),
        ),
      ).toEqual(['DEPLOYMENT_TARGET_NOT_BOUND']);
    }
  });

  it('on Vercel the practice root binds no target', async () => {
    expect(
      await inspect(
        bootEnv({
          VERCEL: '1',
          VERCEL_ENV: 'production',
          VERCEL_PROJECT_ID: 'prj_practice',
        }),
      ),
    ).toEqual(['DEPLOYMENT_TARGET_NOT_BOUND']);
  });

  it('a boot policy tampered by one byte is refused before parsing', async () => {
    expect(
      await inspect(
        bootEnv({
          BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(
            out,
            'boot-policy-tampered.json',
          ),
        }),
      ),
    ).toEqual(['BOOT_POLICY_ANCHOR_MISMATCH']);
  });

  it('a boot receipt signed by a different throwaway root is refused', async () => {
    expect(
      await inspect(
        bootEnv({
          BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: join(
            out,
            'boot-receipt-wrong-root.json',
          ),
          BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST:
            practiceEnv.PRACTICE_BOOT_RECEIPT_WRONG_ROOT_DIGEST,
        }),
      ),
    ).toEqual(['BOOT_RECEIPT_SIGNATURE_INVALID']);
  });

  it('only the good profile verifies; unsigned, tampered and wrong-key variants serve nothing; expired is past its window', () => {
    const policy = JSON.parse(read('boot-policy.json')) as BootPolicy;
    // The SQL stand-in stores the digest of the intended body for every variant.
    const trusted = (variant: string) => {
      const bytes = read(`profile-${variant}.json`);
      const parsed = JSON.parse(bytes) as { body: unknown };
      return storedProfileStillTrusted(
        bytes,
        manifestDigest(parsed.body),
        policy,
      );
    };
    expect(trusted('good')).not.toBeNull();
    expect(trusted('unsigned')).toBeNull();
    expect(trusted('tampered')).toBeNull();
    expect(trusted('wrong-key')).toBeNull();
    const expired = trusted('expired');
    expect(Date.parse(expired?.effective_to ?? '')).toBeLessThan(Date.now());
    expect(read('standin-good.sql')).toContain(
      manifestDigest(
        (JSON.parse(read('profile-good.json')) as { body: unknown }).body,
      ),
    );
  });

  it('admits only list A rows plus the named probes and BFF session rows, and leaves the omitted op out of the profile', () => {
    const allow = JSON.parse(
      practiceEnv.PRACTICE_RELEASE_ALLOWLIST_JSON,
    ) as string[];
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    for (const id of allow) {
      const entry = RELEASE_CATALOGUE_ENTRIES.find(
        (e) => e.catalogue_operation_id === id,
      );
      expect(
        listA.has(entry?.requirement_id ?? '') ||
          id.startsWith('meta.health.') ||
          id.startsWith('auth.bff.web_session_'),
      ).toBe(true);
    }
    const good = JSON.parse(read('profile-good.json')) as {
      body: { enabled_operations: string[] };
    };
    expect(good.body.enabled_operations).not.toContain(
      'backend:GET /api/v1/academic-publication/grades/history/:learnerId',
    );
    expect(read('standin-good.sql')).toContain('PRACTICE STAND-IN');
  });

  it('refuses to write inside a git tree, and leaves nothing behind', () => {
    const target = join(BACKEND, 'practice-root-must-not-exist');
    const run = generate(target);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(
      'Refusing a practice release root inside a git tree',
    );
    expect(existsSync(target)).toBe(false);
  });

  describe('ADR-007 T3/T5: the cohort-free PUBLICATION baseline and its response proof', () => {
    const baselineOut = join(
      mkdtempSync(join(tmpdir(), 'bp-practice-baseline-')),
      'root',
    );
    const fixtureRoot = () => {
      const code = `import {fixtureArtifact} from ${JSON.stringify(join(BACKEND, 'scripts', 'pre-principal-response-fixture.mjs'))};
console.log(fixtureArtifact({}).root);`;
      const run = spawnSync(
        process.execPath,
        ['--input-type=module', '-e', code],
        { encoding: 'utf8' },
      );
      expect(run.status).toBe(0);
      return ownResponseArtifact(run.stdout.trim());
    };
    const baselineRead = (name: string) =>
      readFileSync(join(baselineOut, name), 'utf8');

    it('runs the proof script on the built artifact and writes a baseline listing exactly the three ids', () => {
      const run = generate(baselineOut, [
        '--artifact-root',
        fixtureRoot(),
        '--response-proof-script',
        PROOF_SCRIPT,
      ]);
      expect(run.stderr).toBe('');
      expect(run.status).toBe(0);
      const baseline = JSON.parse(baselineRead('baseline-profile.json')) as {
        body: ProfileManifestBody;
        signatures: { key_id: string }[];
      };
      const env = Object.fromEntries(
        baselineRead('practice.env')
          .trim()
          .split('\n')
          .map((line) => [
            line.slice(0, line.indexOf('=')),
            line.slice(line.indexOf('=') + 2, -1),
          ]),
      );
      expect(baseline.body.cohort).toBeNull();
      expect(baseline.body.scope).toEqual({
        kind: 'PUBLICATION',
        publication_id: env.PRACTICE_TARGET_KEY,
      });
      expect(baseline.body.enabled_operations).toEqual([
        ...PRE_PRINCIPAL_EXECUTION_IDS,
      ]);
      expect(env.PRACTICE_BASELINE_DIGEST).toBe(manifestDigest(baseline.body));
      // The proof is for exactly this artifact's digest.
      const artifact = JSON.parse(baselineRead('artifact-manifest.json')) as {
        body: unknown;
      };
      const proof = JSON.parse(baselineRead('response-proof.json')) as {
        artifact_manifest_digest: string;
        evidence_digest: string;
      };
      expect(proof.artifact_manifest_digest).toBe(
        manifestDigest(artifact.body),
      );
      expect(env.PRACTICE_RESPONSE_EVIDENCE_DIGEST).toBe(proof.evidence_digest);
      expect(baseline.body.evidence_digests).toEqual([proof.evidence_digest]);
      // Signed by the online practice key (PROFILE_SIGNER), never the root key.
      const policy = JSON.parse(baselineRead('boot-policy.json')) as BootPolicy;
      const signer = policy.keys.find(
        (key) => key.key_id === baseline.signatures[0].key_id,
      );
      expect(signer?.roles).toContain('PROFILE_SIGNER');
      expect(signer?.roles).not.toContain('RECOVERY_ROOT');
    });

    it('refuses one flag without the other and leaves no baseline', () => {
      const alone = join(
        mkdtempSync(join(tmpdir(), 'bp-practice-baseline-')),
        'root',
      );
      const run = generate(alone, ['--response-proof-script', PROOF_SCRIPT]);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain('go together');
      expect(existsSync(join(alone, 'baseline-profile.json'))).toBe(false);
    });
  });
});
