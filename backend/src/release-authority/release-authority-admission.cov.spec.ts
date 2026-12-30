import { Prisma } from '@prisma/client';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { sha256Digest } from './release-authority-canonical.helper';
import type { AdmissionContext } from './manifest-admission.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const ctx: AdmissionContext = {
  policy: testPolicy([{ signer: testSigner('o'), roles: ['ARTIFACT_SIGNER'] }]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const intent = { intent_id: 'i1', request_id: 'r1', actor_ref: 'owner' };

describe('ReleaseAuthorityAdmissionStore refusals and failures', () => {
  it('refuses an unparseable artifact manifest without writing', async () => {
    const tx = {
      release_authority_audit: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      release_authority_fences: { findUnique: jest.fn() },
      release_authority_manifests: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const store = new ReleaseAuthorityAdmissionStore(prisma as never);
    await expect(store.admitArtifact('not json', ctx, intent)).resolves.toEqual(
      {
        outcome: 'REFUSED',
        findings: ['MANIFEST_UNPARSEABLE'],
      },
    );
    expect(tx.release_authority_manifests.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('maps a unique-key collision to an already-admitted refusal', async () => {
    const err = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const store = new ReleaseAuthorityAdmissionStore({
      $transaction: jest.fn().mockRejectedValue(err),
    } as never);
    await expect(store.admitArtifact('x', ctx, intent)).resolves.toEqual({
      outcome: 'REFUSED',
      findings: ['ALREADY_ADMITTED_OR_SEQUENCE_TAKEN'],
    });
  });

  it('maps the database revoked-key guard to the typed KEY_REVOKED finding (a revocation that raced the read)', async () => {
    const err = new Prisma.PrismaClientUnknownRequestError(
      'ERROR: release_authority.key_revoked',
      { clientVersion: 'x' },
    );
    const store = new ReleaseAuthorityAdmissionStore({
      $transaction: jest.fn().mockRejectedValue(err),
    } as never);
    await expect(store.admitProfile('x', ctx, intent)).resolves.toEqual({
      outcome: 'REFUSED',
      findings: ['KEY_REVOKED'],
    });
  });

  it('reports unavailable for any other storage failure', async () => {
    const store = new ReleaseAuthorityAdmissionStore({
      $transaction: jest.fn().mockRejectedValue(new Error('conn')),
    } as never);
    await expect(store.admitArtifact('x', ctx, intent)).resolves.toEqual({
      outcome: 'UNAVAILABLE',
    });
    const other = new Prisma.PrismaClientKnownRequestError('fk', {
      code: 'P2003',
      clientVersion: 'x',
    });
    const store2 = new ReleaseAuthorityAdmissionStore({
      $transaction: jest.fn().mockRejectedValue(other),
    } as never);
    await expect(store2.admitProfile('x', ctx, intent)).resolves.toEqual({
      outcome: 'UNAVAILABLE',
    });
  });
});
