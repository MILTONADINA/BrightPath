import { sign } from 'node:crypto';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OPERATOR_ROSTER_SCHEMA } from '../../auth/role-grants/authority-operator-roster.helper';
import { OPERATOR_ROSTER_FILE_ENV } from '../../auth/role-grants/operator-roster.source';
import {
  sha256Digest,
  signingPayload,
} from '../../release-authority/release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from '../../release-authority/testing/release-authority.fixtures';

/** Isolated test boot and roster, read by InstalledOperatorRosterSource. */
export async function installEvidenceRoster(
  people: string[],
  capabilities: string[],
) {
  const signer = testSigner('owner-1');
  const policy = testPolicy([
    { signer, roles: ['OWNER_APPROVER'] },
    { signer: testSigner('artifact-1'), roles: ['ARTIFACT_SIGNER'] },
    { signer: testSigner('profile-1'), roles: ['PROFILE_SIGNER'] },
  ]);
  const bytes = JSON.stringify(policy);
  const issued_at = new Date(Date.now() - 60_000).toISOString();
  const expires_at = new Date(Date.now() + 3_600_000).toISOString();
  const body = {
    schema: OPERATOR_ROSTER_SCHEMA,
    target: TEST_TARGET,
    sequence: 1,
    issued_at,
    expires_at,
    entries: people.map((person_id) => ({
      person_id,
      capabilities,
      effective_from: issued_at,
      expires_at,
      revoked: false,
    })),
  };
  const signature = sign(
    null,
    signingPayload(OPERATOR_ROSTER_SCHEMA, body),
    signer.privateKey,
  ).toString('base64');
  const dir = await mkdtemp(join(tmpdir(), 'operator-evidence-'));
  const path = join(dir, 'roster.json');
  await writeFile(
    path,
    JSON.stringify({
      body,
      signatures: [{ key_id: 'owner-1', algorithm: 'ed25519', signature }],
    }),
    { mode: 0o600 },
  );
  process.env[OPERATOR_ROSTER_FILE_ENV] = path;
  return {
    boot: {
      policy_bytes: bytes,
      anchor_digest: sha256Digest(bytes),
      observation: testObservation({ target: TEST_TARGET }),
      catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
      target: TEST_TARGET,
      artifact_manifest_digest: sha256Digest('test-artifact'),
    },
    async remove() {
      delete process.env[OPERATOR_ROSTER_FILE_ENV];
      await unlink(path);
      await rmdir(dir);
    },
  };
}
