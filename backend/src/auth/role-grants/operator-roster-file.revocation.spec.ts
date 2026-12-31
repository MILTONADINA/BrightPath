/**
 * Feature 30 FR-091 / ADR-007 D-CP-7: a release key revoked at runtime for the
 * deployment target never counts toward the operator roster's quorum.
 */
import type { ModuleRef } from '@nestjs/core';
import { sign } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  sha256Digest,
  signingPayload,
} from '../../release-authority/release-authority-canonical.helper';
import { deploymentTargetKey } from '../../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from '../../release-authority/testing/release-authority.fixtures';
import {
  OPERATOR_ROSTER_SCHEMA,
  verifyOperatorRoster,
} from './authority-operator-roster.helper';
import {
  FileOperatorRosterSource,
  OPERATOR_ROSTER_FILE_VARIABLE as OPERATOR_ROSTER_FILE_ENV,
} from './operator-roster-file.source';
import type { RoleGrantClient } from './role-grant.resolver';

const owner = testSigner('owner-key');
const policy = testPolicy([
  { signer: owner, roles: ['OWNER_APPROVER'] },
  { signer: testSigner('artifact-key'), roles: ['ARTIFACT_SIGNER'] },
  { signer: testSigner('profile-key'), roles: ['PROFILE_SIGNER'] },
]);
const bytes = JSON.stringify(policy);
const boot = {
  policy_bytes: bytes,
  anchor_digest: sha256Digest(bytes),
  observation: testObservation({ target: TEST_TARGET }),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
  target: TEST_TARGET,
  artifact_manifest_digest: sha256Digest('installed-artifact-manifest'),
};

function rosterRecord(): string {
  const body = {
    schema: OPERATOR_ROSTER_SCHEMA,
    target: TEST_TARGET,
    sequence: 1,
    issued_at: new Date(Date.now() - 60_000).toISOString(),
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    entries: [],
  };
  const signature = sign(
    null,
    signingPayload(OPERATOR_ROSTER_SCHEMA, body),
    owner.privateKey,
  ).toString('base64');
  return JSON.stringify({
    body,
    signatures: [{ key_id: 'owner-key', algorithm: 'ed25519', signature }],
  });
}

/** The stored revocation set, keyed by target as the control plane writes it. */
function store(rows: { target_key: string; key_id: string }[]) {
  return {
    release_authority_key_revocations: {
      findMany: (args: { where: { target_key: string } }) =>
        Promise.resolve(
          rows.filter((r) => r.target_key === args.where.target_key),
        ),
    },
  } as unknown as RoleGrantClient;
}

describe('operator roster and runtime key revocation', () => {
  const target_key = deploymentTargetKey(TEST_TARGET);
  const source = new FileOperatorRosterSource({
    get: () => boot,
  } as unknown as ModuleRef);
  const previous = process.env[OPERATOR_ROSTER_FILE_ENV];
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'roster-'));
    const path = join(dir, 'roster.json');
    await writeFile(path, rosterRecord());
    process.env[OPERATOR_ROSTER_FILE_ENV] = path;
  });
  afterAll(async () => {
    if (previous === undefined) delete process.env[OPERATOR_ROSTER_FILE_ENV];
    else process.env[OPERATOR_ROSTER_FILE_ENV] = previous;
    await rm(dir, { recursive: true, force: true });
  });

  const verified = async (tx: RoleGrantClient) =>
    verifyOperatorRoster(await source.current(tx), new Date());

  it('verifies a roster whose key is not revoked', async () => {
    const elsewhere = { target_key: 'another-target', key_id: 'owner-key' };
    const other = { target_key, key_id: 'artifact-key' };
    await expect(verified(store([elsewhere, other]))).resolves.toMatchObject({
      sequence: 1,
    });
  });

  it('refuses a roster signed by a key revoked at runtime', async () => {
    const tx = store([{ target_key, key_id: 'owner-key' }]);
    await expect(verified(tx)).resolves.toBeNull();
  });

  it('refuses when the revocation set cannot be read', async () => {
    const tx = {
      release_authority_key_revocations: {
        findMany: () => Promise.reject(new Error('unreadable')),
      },
    } as unknown as RoleGrantClient;
    await expect(source.current(tx)).resolves.toBeNull();
  });

  it('refuses a revocation set past the ceiling', async () => {
    const rows = Array.from({ length: 257 }, (_, i) => ({
      target_key,
      key_id: `k-${i}`,
    }));
    await expect(source.current(store(rows))).resolves.toBeNull();
  });
});
