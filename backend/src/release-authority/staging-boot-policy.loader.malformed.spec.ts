/**
 * INV-AUTHZ-045: the staging boot verifier admits nothing from a malformed
 * policy or manifest. Each defect below is applied to a control configuration
 * that verifies, and each answers the one closed configuration error.
 */
import { mkdtempSync } from '../../test/temp-root';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  canonicalJson,
  resolveStagingReleaseAdmission,
} from './staging-boot-policy.loader';

const REQUIREMENT = 'BP-INVITATION-ISSUE-001';
const REFUSAL = 'Invalid staging release authority configuration';

type Json = Record<string, unknown>;

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'bp-boot-policy-malformed-'));
  const keys = generateKeyPairSync('ed25519');
  const policy: Json = {
    schema: 'bp.boot-policy.staging.v1',
    environment_id: 'local-test',
    keys: [
      {
        kid: 'root',
        alg: 'Ed25519',
        public_key_spki_b64: keys.publicKey
          .export({ type: 'spki', format: 'der' })
          .toString('base64'),
      },
    ],
  };
  const payload: Json = {
    schema: 'bp.profile-manifest.v1',
    profile_id: 'local-profile',
    environment_id: 'local-test',
    admitted_requirements: [REQUIREMENT],
    cells: { [REQUIREMENT]: { '005': 'APPLIES' } },
    not_after: new Date(Date.now() + 86_400_000).toISOString(),
  };
  const policyFile = join(dir, 'policy.json');
  const manifestFile = join(dir, 'manifest.json');
  const env: Record<string, string> = {
    NODE_ENV: 'development',
    RELEASE_BOOT_POLICY_FILE: policyFile,
    RELEASE_BOOT_POLICY_SHA256: '',
    RELEASE_PROFILE_MANIFEST_FILE: manifestFile,
    RELEASE_ENVIRONMENT_ID: 'local-test',
  };
  /** Writes the policy bytes with their true digest and a truly signed manifest. */
  function write(policyBytes: string = JSON.stringify(policy)) {
    writeFileSync(policyFile, policyBytes);
    env.RELEASE_BOOT_POLICY_SHA256 = createHash('sha256')
      .update(policyBytes)
      .digest('hex');
    writeFileSync(
      manifestFile,
      JSON.stringify({
        payload,
        kid: 'root',
        signature_b64: sign(
          null,
          Buffer.from(canonicalJson(payload)),
          keys.privateKey,
        ).toString('base64'),
      }),
    );
  }
  write();
  return {
    env,
    policy,
    payload,
    write,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

function withFixture(work: (f: ReturnType<typeof fixture>) => void) {
  const f = fixture();
  try {
    work(f);
  } finally {
    f.cleanup();
  }
}

describe('INV-AUTHZ-045 staging boot verifier refuses malformed authority', () => {
  it('control: the well-formed configuration admits its listed requirement', () => {
    withFixture((f) => {
      expect([...resolveStagingReleaseAdmission(f.env).admitted]).toEqual([
        REQUIREMENT,
      ]);
    });
  });

  it('canonicalisation refuses a value JSON cannot represent', () => {
    expect(() => canonicalJson(undefined)).toThrow('Invalid canonical JSON');
    expect(() => canonicalJson({ a: () => 1 })).toThrow(
      'Invalid canonical JSON',
    );
  });

  it.each([
    ['an array', '[]'],
    ['null', 'null'],
    ['a string', '"policy"'],
  ])('a policy document that is %s is refused', (_label, bytes) => {
    withFixture((f) => {
      f.write(bytes);

      expect(() => resolveStagingReleaseAdmission(f.env)).toThrow(REFUSAL);
    });
  });

  it.each([
    ['an extra policy field', (p: Json) => (p.note = 'extra')],
    ['a missing policy field', (p: Json) => delete p.environment_id],
    ['another policy schema', (p: Json) => (p.schema = 'bp.boot-policy.v2')],
    ['no keys', (p: Json) => (p.keys = [])],
    ['keys that are not a list', (p: Json) => (p.keys = { root: 'key' })],
    [
      'a key entry with an extra field',
      (p: Json) => Object.assign((p.keys as Json[])[0], { use: 'sig' }),
    ],
    [
      'a key of another declared algorithm',
      (p: Json) => ((p.keys as Json[])[0].alg = 'ES256'),
    ],
    [
      'a duplicate key id',
      (p: Json) => (p.keys as Json[]).push({ ...(p.keys as Json[])[0] }),
    ],
    [
      'a key that is not canonical base64',
      (p: Json) =>
        ((p.keys as Json[])[0].public_key_spki_b64 = `${String(
          (p.keys as Json[])[0].public_key_spki_b64,
        )}\n`),
    ],
    ['an empty key id', (p: Json) => ((p.keys as Json[])[0].kid = '')],
    [
      'a key declared Ed25519 whose bytes are another key type',
      (p: Json) =>
        ((p.keys as Json[])[0].public_key_spki_b64 = generateKeyPairSync('ec', {
          namedCurve: 'P-256',
        })
          .publicKey.export({ type: 'spki', format: 'der' })
          .toString('base64')),
    ],
  ])('a policy with %s is refused', (_label, mutate) => {
    withFixture((f) => {
      mutate(f.policy);
      f.write();

      expect(() => resolveStagingReleaseAdmission(f.env)).toThrow(REFUSAL);
    });
  });

  it('a policy for another environment is refused', () => {
    withFixture((f) => {
      f.policy.environment_id = 'other-environment';
      f.write();

      expect(() => resolveStagingReleaseAdmission(f.env)).toThrow(REFUSAL);
    });
  });

  it.each([
    [
      'admitted requirements that are not a list',
      (p: Json) => (p.admitted_requirements = REQUIREMENT),
    ],
    [
      'an admitted requirement that is not a string',
      (p: Json) => (p.admitted_requirements = [REQUIREMENT, 7]),
    ],
    ['an extra payload field', (p: Json) => (p.note = 'extra')],
    [
      'an unknown cell value',
      (p: Json) => (p.cells = { [REQUIREMENT]: { '005': 'WAIVED' } }),
    ],
  ])('a truly signed manifest with %s is refused', (_label, mutate) => {
    withFixture((f) => {
      mutate(f.payload);
      f.write();

      expect(() => resolveStagingReleaseAdmission(f.env)).toThrow(REFUSAL);
    });
  });
});
