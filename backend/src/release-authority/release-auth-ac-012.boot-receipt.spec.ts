/**
 * RELEASE-AUTH-AC-012 boot-installation receipt (ADR-007 contract BR-7..BR-21,
 * CTO decisions D-AC12-1..8). One test per BOOT_RECEIPT_* refusal and one
 * positive installation. Every key here is a disposable in-memory Ed25519 key
 * generated at test time; no real receipt or real key exists in this repo.
 */
import { mkdtempSync } from '../../test/temp-root';
import { generateKeyPairSync, sign } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from './boot-installation-receipt.helper';
import {
  inspectProductionBoot,
  installProductionBoot,
} from './production-boot-policy.loader';
import {
  ReleaseAuthorityBootInstallationStore,
  type BootInstallationRow,
} from './release-authority-boot-installation.service';
import {
  sha256Digest,
  signingPayload,
} from './release-authority-canonical.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import type { BootPolicy } from './release-authority.types';
import {
  TEST_BUILD_PROVENANCE_DIGEST,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_VERIFIER_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
  type TestSigner,
} from './testing/release-authority.fixtures';

const dir = mkdtempSync(join(tmpdir(), 'bp-boot-receipt-'));
const owner = testSigner('disposable-owner');
const root = testSigner('test-recovery-root');
const TARGET_KEY = 'self-hosted:test-instance-1:local-test';
const NOW = Date.parse('2026-11-22T12:00:00.000Z');
let fileSeq = 0;

function policyFor(
  overrides: Partial<BootPolicy> = {},
  rootEntry: Partial<{
    revoked: boolean;
    roles: BootPolicy['keys'][0]['roles'];
    signer: TestSigner;
  }> = {},
): BootPolicy {
  return testPolicy(
    [
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
      {
        signer: rootEntry.signer ?? root,
        roles: rootEntry.roles ?? ['RECOVERY_ROOT'],
        revoked: rootEntry.revoked,
      },
    ],
    overrides,
  );
}

function put(text: string): string {
  fileSeq += 1;
  const path = join(dir, `f${fileSeq}.json`);
  writeFileSync(path, text);
  return path;
}

function body(
  policyDigest: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
    boot_policy_digest: policyDigest,
    verifier_digest: TEST_VERIFIER_DIGEST,
    build_provenance_digest: TEST_BUILD_PROVENANCE_DIGEST,
    target_key: TARGET_KEY,
    root_key_id: 'test-recovery-root',
    owner_ref: 'owner-person-1',
    issued_at: '2026-11-22T11:00:00.000Z',
    anti_rollback_version: 1,
    idempotency_key: 'boot-install-v1',
    ...overrides,
  };
}

function signed(
  b: Record<string, unknown>,
  signers: { signer: TestSigner; key_id?: string; algorithm?: string }[] = [
    { signer: root },
  ],
): string {
  const payload = signingPayload(BOOT_INSTALLATION_RECEIPT_SCHEMA, b);
  return JSON.stringify({
    body: b,
    signatures: signers.map((s) => ({
      key_id: s.key_id ?? s.signer.key_id,
      algorithm: s.algorithm ?? 'ed25519',
      signature: sign(null, payload, s.signer.privateKey).toString('base64'),
    })),
  });
}

interface Case {
  policy?: BootPolicy;
  receipt?: (policyDigest: string) => string;
  env?: Record<string, string | undefined>;
}
function setup(c: Case = {}) {
  const policyBytes = JSON.stringify(c.policy ?? policyFor());
  const policyDigest = sha256Digest(policyBytes);
  const receiptBytes = (c.receipt ?? ((d) => signed(body(d))))(policyDigest);
  const env: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: put(policyBytes),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: policyDigest,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: put(receiptBytes),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest(receiptBytes),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: 'test-recovery-root',
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: root.publicKeyB64,
    ...c.env,
  };
  return { env, policyBytes, policyDigest, receiptBytes };
}

const ARTIFACT_DIGEST = sha256Digest('disposable-artifact-manifest');
const probe = (overrides = {}) => ({
  observe: () => testObservation(overrides),
  buildIdentity: () => ({
    ok: true as const,
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
    artifact_manifest_digest: ARTIFACT_DIGEST,
  }),
});
const clock = () => NOW;
const findings = (c: Case = {}, observed = {}, now: () => number = clock) =>
  inspectProductionBoot(setup(c).env, probe(observed), now).findings;

function fakeStore(rows: BootInstallationRow[] = [], fail?: Error) {
  const transaction = jest.fn(
    async (fn: (tx: unknown) => Promise<unknown>, _opts: unknown) => {
      if (fail) throw fail;
      return fn({
        release_authority_boot_installations: {
          findUnique: async ({
            where,
          }: {
            where: { idempotency_key: string };
          }) =>
            rows.find((r) => r.idempotency_key === where.idempotency_key) ??
            null,
          findFirst: async ({ where }: { where: { target_key: string } }) =>
            rows
              .filter((r) => r.target_key === where.target_key)
              .sort((a, b) =>
                Number(b.anti_rollback_version - a.anti_rollback_version),
              )[0] ?? null,
          create: async ({ data }: { data: BootInstallationRow }) => {
            rows.push({ ...data });
            return data;
          },
        },
      });
    },
  );
  const prisma = { $transaction: transaction };
  return {
    store: new ReleaseAuthorityBootInstallationStore(prisma as never),
    rows,
    transaction,
  };
}

describe('RELEASE-AUTH-AC-012 boot-installation receipt (disposable keys only)', () => {
  describe('protected installation inputs (BR-7, D-AC12-1)', () => {
    it('absent receipt inputs refuse BOOT_RECEIPT_MISSING (de-installation, D-AC12-6)', () => {
      expect(
        findings({
          env: {
            BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: undefined,
            BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: undefined,
          },
        }),
      ).toEqual(['BOOT_RECEIPT_MISSING']);
    });
    it.each([
      { BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: 'receipt.json' },
      { BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: 'sha256:bad' },
      { BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: undefined },
      { BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: '' },
    ])(
      'malformed receipt input %o refuses BOOT_RECEIPT_INSTALLATION_INVALID',
      (env) => {
        expect(findings({ env })).toEqual([
          'BOOT_RECEIPT_INSTALLATION_INVALID',
        ]);
      },
    );
    it('absent root key inputs refuse BOOT_RECEIPT_ROOT_KEY_MISSING', () => {
      expect(
        findings({
          env: {
            BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: undefined,
            BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: undefined,
          },
        }),
      ).toEqual(['BOOT_RECEIPT_ROOT_KEY_MISSING']);
    });
    it.each([
      { BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: 'bad id with spaces' },
      { BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: undefined },
      {
        BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: generateKeyPairSync('ec', {
          namedCurve: 'P-256',
        })
          .publicKey.export({ format: 'der', type: 'spki' })
          .toString('base64'),
      },
      { BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: 'not-a-key' },
    ])(
      'invalid root key input %# refuses BOOT_RECEIPT_ROOT_KEY_INVALID',
      (env) => {
        expect(findings({ env })).toEqual(['BOOT_RECEIPT_ROOT_KEY_INVALID']);
      },
    );
    it('unreadable receipt refuses BOOT_RECEIPT_UNREADABLE', () => {
      expect(
        findings({
          env: {
            BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: join(dir, 'absent.json'),
          },
        }),
      ).toEqual(['BOOT_RECEIPT_UNREADABLE']);
    });
    it('receipt bytes not matching their pin refuse BOOT_RECEIPT_ANCHOR_MISMATCH before parsing', () => {
      expect(
        findings({
          env: {
            BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest('other'),
          },
        }),
      ).toEqual(['BOOT_RECEIPT_ANCHOR_MISMATCH']);
    });
    it('policy faults are reported before any receipt is read', () => {
      expect(
        findings({}, { verifier_digest: sha256Digest('other-verifier') }),
      ).toEqual(['VERIFIER_DIGEST_MISMATCH']);
    });
  });

  describe('envelope (BR-8)', () => {
    it('duplicate JSON key refuses BOOT_RECEIPT_DUPLICATE_KEY', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d)).replace('{"body":{', '{"body":{"schema":"x",'),
        }),
      ).toEqual(['BOOT_RECEIPT_DUPLICATE_KEY']);
    });
    it('unparseable bytes refuse BOOT_RECEIPT_UNPARSEABLE', () => {
      expect(findings({ receipt: () => '{not json' })).toEqual([
        'BOOT_RECEIPT_UNPARSEABLE',
      ]);
    });
    it('an expires_at field (D-AC12-3) or a missing field refuses BOOT_RECEIPT_SHAPE_INVALID', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { expires_at: '2027-01-01T00:00:00.000Z' })),
        }),
      ).toEqual(['BOOT_RECEIPT_SHAPE_INVALID:body:UNKNOWN_FIELD:expires_at']);
      const missing = body('x');
      delete missing.idempotency_key;
      expect(findings({ receipt: () => signed(missing) })).toEqual([
        'BOOT_RECEIPT_SHAPE_INVALID:body:MISSING_FIELD:idempotency_key',
      ]);
    });
    it('wrong schema refuses BOOT_RECEIPT_SCHEMA_UNKNOWN', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { schema: 'brightpath.release-owner-receipt.v1' })),
        }),
      ).toEqual(['BOOT_RECEIPT_SCHEMA_UNKNOWN']);
    });
    it('non-array signatures refuse BOOT_RECEIPT_SIGNATURES_INVALID', () => {
      expect(
        findings({
          receipt: (d) => JSON.stringify({ body: body(d), signatures: {} }),
        }),
      ).toEqual(['BOOT_RECEIPT_SIGNATURES_INVALID']);
    });
  });

  describe('bindings (BR-9..BR-11, BR-13, BR-15, D-AC12-4, D-AC12-8)', () => {
    it('receipt for other policy bytes refuses BOOT_RECEIPT_POLICY_DIGEST_MISMATCH', () => {
      expect(
        findings({ receipt: () => signed(body(sha256Digest('other-policy'))) }),
      ).toEqual(['BOOT_RECEIPT_POLICY_DIGEST_MISMATCH']);
    });
    it('verifier digest not equal to policy/observation refuses BOOT_RECEIPT_VERIFIER_DIGEST_MISMATCH', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { verifier_digest: sha256Digest('other') })),
        }),
      ).toEqual(['BOOT_RECEIPT_VERIFIER_DIGEST_MISMATCH']);
    });
    it('no build-provenance observation refuses BOOT_RECEIPT_PROVENANCE_UNOBSERVED', () => {
      expect(findings({}, { build_provenance_digest: null })).toEqual([
        'BOOT_RECEIPT_PROVENANCE_UNOBSERVED',
      ]);
    });
    it('non-digest provenance refuses BOOT_RECEIPT_PROVENANCE_DIGEST_INVALID', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { build_provenance_digest: 'sha256:short' })),
        }),
      ).toEqual(['BOOT_RECEIPT_PROVENANCE_DIGEST_INVALID']);
    });
    it('provenance not equal to the observation refuses BOOT_RECEIPT_PROVENANCE_MISMATCH', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(
              body(d, { build_provenance_digest: sha256Digest('other-build') }),
            ),
        }),
      ).toEqual(['BOOT_RECEIPT_PROVENANCE_MISMATCH']);
    });
    it('another target refuses BOOT_RECEIPT_WRONG_TARGET', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { target_key: 'self-hosted:other:local-test' })),
        }),
      ).toEqual(['BOOT_RECEIPT_WRONG_TARGET']);
    });
    it.each(['disposable-owner', 'test-recovery-root', 'bad owner ref'])(
      'owner_ref %s refuses BOOT_RECEIPT_OWNER_REF_INVALID',
      (ref) => {
        expect(
          findings({ receipt: (d) => signed(body(d, { owner_ref: ref })) }),
        ).toEqual(['BOOT_RECEIPT_OWNER_REF_INVALID']);
      },
    );
    it.each([2, '1', 1.5])(
      'anti_rollback_version %p not equal to policy_version refuses BOOT_RECEIPT_VERSION_MISMATCH',
      (v) => {
        expect(
          findings({
            receipt: (d) => signed(body(d, { anti_rollback_version: v })),
          }),
        ).toEqual(['BOOT_RECEIPT_VERSION_MISMATCH']);
      },
    );
    it('invalid idempotency key refuses BOOT_RECEIPT_IDEMPOTENCY_KEY_INVALID', () => {
      expect(
        findings({ receipt: (d) => signed(body(d, { idempotency_key: '' })) }),
      ).toEqual(['BOOT_RECEIPT_IDEMPOTENCY_KEY_INVALID']);
    });
  });

  describe('signer (BR-2, BR-3, BR-12, D-AC12-1, D-AC12-2)', () => {
    it('root_key_id other than the installed key refuses BOOT_RECEIPT_ROOT_KEY_MISMATCH', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { root_key_id: 'disposable-owner' }), [
              { signer: root, key_id: 'disposable-owner' },
            ]),
        }),
      ).toEqual([
        'BOOT_RECEIPT_ROOT_KEY_MISMATCH',
        'BOOT_RECEIPT_SIGNER_UNAUTHORIZED',
      ]);
    });
    it('installed root not named by policy recovery_root refuses BOOT_RECEIPT_ROOT_KEY_MISMATCH', () => {
      expect(
        findings({ policy: policyFor({ recovery_root: 'another-root' }) }),
      ).toEqual(['BOOT_RECEIPT_ROOT_KEY_MISMATCH']);
    });
    it('installed root absent from the policy refuses BOOT_RECEIPT_ROOT_KEY_NOT_IN_POLICY', () => {
      const policy = testPolicy([
        {
          signer: owner,
          roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
        },
      ]);
      expect(findings({ policy })).toEqual([
        'BOOT_RECEIPT_ROOT_KEY_NOT_IN_POLICY',
      ]);
    });
    it('revoked root refuses BOOT_RECEIPT_ROOT_KEY_REVOKED', () => {
      expect(findings({ policy: policyFor({}, { revoked: true }) })).toEqual([
        'BOOT_RECEIPT_ROOT_KEY_REVOKED',
      ]);
    });
    it('root key without RECOVERY_ROOT refuses BOOT_RECEIPT_ROOT_KEY_NOT_RECOVERY_ROOT', () => {
      expect(
        findings({ policy: policyFor({}, { roles: ['OWNER_APPROVER'] }) }),
      ).toEqual(['BOOT_RECEIPT_ROOT_KEY_NOT_RECOVERY_ROOT']);
    });
    it('a key listed only inside the policy never authenticates the receipt (D-AC12-1)', () => {
      const impostor = testSigner('test-recovery-root');
      expect(
        findings({
          policy: policyFor({}, { signer: impostor }),
          receipt: (d) => signed(body(d), [{ signer: impostor }]),
        }),
      ).toEqual([
        'BOOT_RECEIPT_ROOT_KEY_MATERIAL_MISMATCH',
        'BOOT_RECEIPT_SIGNATURE_INVALID',
      ]);
    });
    it.each([0, 2])(
      '%i signatures refuse BOOT_RECEIPT_SIGNATURE_COUNT_INVALID',
      (n) => {
        expect(
          findings({
            receipt: (d) =>
              signed(
                body(d),
                Array.from({ length: n }, () => ({ signer: root })),
              ),
          }),
        ).toEqual(['BOOT_RECEIPT_SIGNATURE_COUNT_INVALID']);
      },
    );
    it('malformed signature refuses BOOT_RECEIPT_SIGNATURE_MALFORMED', () => {
      expect(
        findings({
          receipt: (d) =>
            JSON.stringify({
              body: body(d),
              signatures: [{ key_id: 'test-recovery-root' }],
            }),
        }),
      ).toEqual(['BOOT_RECEIPT_SIGNATURE_MALFORMED']);
    });
    it('signature by another key id refuses BOOT_RECEIPT_SIGNER_UNAUTHORIZED', () => {
      expect(
        findings({ receipt: (d) => signed(body(d), [{ signer: owner }]) }),
      ).toEqual([
        'BOOT_RECEIPT_SIGNER_UNAUTHORIZED',
        'BOOT_RECEIPT_SIGNATURE_INVALID',
      ]);
    });
    it('non-Ed25519 algorithm refuses BOOT_RECEIPT_SIGNATURE_ALGORITHM_MISMATCH', () => {
      expect(
        findings({
          receipt: (d) => signed(body(d), [{ signer: root, algorithm: 'rsa' }]),
        }),
      ).toEqual(['BOOT_RECEIPT_SIGNATURE_ALGORITHM_MISMATCH']);
    });
    it('tampered body refuses BOOT_RECEIPT_SIGNATURE_INVALID', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d)).replace('owner-person-1', 'owner-person-2'),
        }),
      ).toEqual(['BOOT_RECEIPT_SIGNATURE_INVALID']);
    });
  });

  describe('time (BR-14, D-AC12-3)', () => {
    it.each(['yesterday', '2026-11-22T11:00:00+01:00', 7])(
      'issued_at %p refuses BOOT_RECEIPT_ISSUED_AT_INVALID',
      (t) => {
        expect(
          findings({ receipt: (d) => signed(body(d, { issued_at: t })) }),
        ).toEqual(['BOOT_RECEIPT_ISSUED_AT_INVALID']);
      },
    );
    it('unreadable local clock refuses BOOT_RECEIPT_CLOCK_UNAVAILABLE', () => {
      expect(findings({}, {}, () => Number.NaN)).toEqual([
        'BOOT_RECEIPT_CLOCK_UNAVAILABLE',
      ]);
    });
    it('issued_at beyond the authoritative clock plus skew refuses BOOT_RECEIPT_ISSUED_IN_FUTURE', () => {
      expect(
        findings(
          {
            receipt: (d) =>
              signed(body(d, { issued_at: '2026-11-22T12:00:04.000Z' })),
          },
          { clock_skew_ms: 2000 },
        ),
      ).toEqual(['BOOT_RECEIPT_ISSUED_IN_FUTURE']);
      expect(
        findings(
          {
            receipt: (d) =>
              signed(body(d, { issued_at: '2026-11-22T12:00:03.000Z' })),
          },
          { clock_skew_ms: 2000 },
        ),
      ).toEqual(['BOOT_RECEIPT_INSTALLATION_UNRECORDED']);
    });
    it('an old issued_at never expires the receipt (no validity cap)', () => {
      expect(
        findings({
          receipt: (d) =>
            signed(body(d, { issued_at: '2020-01-01T00:00:00Z' })),
        }),
      ).toEqual(['BOOT_RECEIPT_INSTALLATION_UNRECORDED']);
    });
  });

  describe('durable anti-rollback record and installation (BR-15, BR-17, BR-18, D-AC12-5, D-AC12-8)', () => {
    it('read-only inspection of a valid receipt stays uninstalled: BOOT_RECEIPT_INSTALLATION_UNRECORDED', () => {
      const result = inspectProductionBoot(setup().env, probe(), clock);
      expect(result.findings).toEqual(['BOOT_RECEIPT_INSTALLATION_UNRECORDED']);
      expect(result.source).toMatchObject({
        policy_bytes: null,
        anchor_digest: null,
        observation: null,
      });
    });

    it('a fully verified receipt installs the boot source in one serializable transaction', async () => {
      const { env, policyBytes, policyDigest, receiptBytes } = setup();
      const { store, rows, transaction } = fakeStore();
      const result = await installProductionBoot(env, probe(), store, clock);
      expect(result.findings).toEqual([]);
      expect(result.source).toMatchObject({
        policy_bytes: policyBytes,
        anchor_digest: policyDigest,
        catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
        artifact_manifest_digest: ARTIFACT_DIGEST,
      });
      expect(result.source.observation).toMatchObject({
        build_provenance_digest: TEST_BUILD_PROVENANCE_DIGEST,
      });
      expect(rows).toEqual([
        expect.objectContaining({
          target_key: TARGET_KEY,
          anti_rollback_version: 1n,
          idempotency_key: 'boot-install-v1',
          receipt_digest: sha256Digest(receiptBytes),
          boot_policy_digest: policyDigest,
          root_key_id: 'test-recovery-root',
        }),
      ]);
      expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    });

    it('replaying the exact current receipt is a no-op (D-AC12-8)', async () => {
      const { env } = setup();
      const { store, rows } = fakeStore();
      await installProductionBoot(env, probe(), store, clock);
      const again = await installProductionBoot(env, probe(), store, clock);
      expect(again.findings).toEqual([]);
      expect(rows).toHaveLength(1);
    });

    it('a version not strictly above the durable record refuses BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC', async () => {
      const { store, rows } = fakeStore([
        {
          target_key: TARGET_KEY,
          anti_rollback_version: 1n,
          idempotency_key: 'earlier',
          receipt_digest: sha256Digest('earlier'),
        },
      ]);
      const result = await installProductionBoot(
        setup().env,
        probe(),
        store,
        clock,
      );
      expect(result.findings).toEqual(['BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC']);
      expect(result.source.policy_bytes).toBeNull();
      expect(rows).toHaveLength(1);
    });

    it('a superseded receipt is never resurrected (BR-18)', async () => {
      const v1 = setup();
      const { store } = fakeStore();
      expect(
        (await installProductionBoot(v1.env, probe(), store, clock)).findings,
      ).toEqual([]);
      const v2 = setup({
        policy: policyFor({ policy_version: 2 }),
        receipt: (d) =>
          signed(
            body(d, {
              anti_rollback_version: 2,
              idempotency_key: 'boot-install-v2',
            }),
          ),
      });
      expect(
        (await installProductionBoot(v2.env, probe(), store, clock)).findings,
      ).toEqual([]);
      expect(
        (await installProductionBoot(v1.env, probe(), store, clock)).findings,
      ).toEqual(['BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC']);
    });

    it('the same idempotency key on a different document refuses BOOT_RECEIPT_IDEMPOTENCY_CONFLICT', async () => {
      const { store } = fakeStore([
        {
          target_key: TARGET_KEY,
          anti_rollback_version: 1n,
          idempotency_key: 'boot-install-v1',
          receipt_digest: sha256Digest('another document'),
        },
      ]);
      expect(
        (await installProductionBoot(setup().env, probe(), store, clock))
          .findings,
      ).toEqual(['BOOT_RECEIPT_IDEMPOTENCY_CONFLICT']);
    });

    it('unreadable durable state refuses BOOT_RECEIPT_RECORD_UNAVAILABLE', async () => {
      const { store } = fakeStore([], new Error('serialization failure'));
      const result = await installProductionBoot(
        setup().env,
        probe(),
        store,
        clock,
      );
      expect(result.findings).toEqual(['BOOT_RECEIPT_RECORD_UNAVAILABLE']);
      expect(result.source.policy_bytes).toBeNull();
    });

    it('a refused receipt never reaches the durable record', async () => {
      const { store, transaction } = fakeStore();
      const result = await installProductionBoot(
        setup({ receipt: () => '{' }).env,
        probe(),
        store,
        clock,
      );
      expect(result.findings).toEqual(['BOOT_RECEIPT_UNPARSEABLE']);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('an installed boot source admits no product operation by itself (BR-17)', async () => {
      const { store } = fakeStore();
      const { source } = await installProductionBoot(
        setup().env,
        probe(),
        store,
        clock,
      );
      const authority = Object.create(ReleaseAuthorityStore.prototype);
      // No ENABLED profile manifest exists for the installed artifact.
      const snapshot = jest.spyOn(authority, 'snapshot').mockResolvedValue({
        manifests: [],
        generation: 0n,
        now: new Date(NOW),
      });
      const gate = new ReleaseAuthorityGate(authority, source);
      const context = new ExecutionContextHost([
        { method: 'GET', route: { path: '/api/v1/widgets' } },
      ]);
      await expect(gate.admitRestricted(context)).rejects.toMatchObject({
        status: 503,
      });
      expect(snapshot).toHaveBeenCalledWith(TARGET_KEY);
    });
  });
});
