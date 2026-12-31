/**
 * ADR-007 D-CP-7 key revocation: document, signer class, idempotency, fence
 * and dependent-disable guards (unit level, in-memory transaction). The
 * database-backed race battery is adr007-control-plane-race.integration.spec.ts.
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { stubDelegateMethod } from '../common/testing/stub-delegate-method.spec-helper';
import type { AdmissionContext } from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { KEY_REVOCATION_SCHEMA } from './release-authority-control-document.helper';
import {
  ReleaseAuthorityControlService,
  type OperatorSession,
} from './release-authority-control.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import {
  REVOCATION_DEPENDENT_CEILING,
  commitRevocation,
} from './release-authority-revocation.helper';
import { commitTransition } from './release-authority-store-transition.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  ownerReceipt,
  signEnvelope,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const root = testSigner('disposable-root');
const online = testSigner('disposable-online-owner');
const victim = testSigner('disposable-profile-signer');
const ctx: AdmissionContext = {
  policy: testPolicy([
    { signer: root, roles: ['OWNER_APPROVER', 'RECOVERY_ROOT'] },
    { signer: online, roles: ['OWNER_APPROVER'] },
    { signer: victim, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER'] },
  ]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const ART = sha256Digest('artifact-by-victim');
const P_DIRECT = sha256Digest('profile-signed-by-victim');
const P_VIA_ART = sha256Digest('profile-on-victim-artifact');
const P_OTHER = sha256Digest('unrelated-profile');
const P_DONE = sha256Digest('already-terminal-profile');

function doc(overrides: Record<string, unknown> = {}, signers = [root]) {
  return signEnvelope(
    {
      schema: KEY_REVOCATION_SCHEMA,
      revoked_key_id: victim.key_id,
      reason: 'COMPROMISED',
      target_key: T,
      expected_fence: 3,
      idempotency_key: 'revoke-1',
      ...overrides,
    },
    signers,
  );
}

type Row = Record<string, unknown>;
function fakeTx(
  opts: {
    revocations?: Row[];
    fence?: Row | null;
    now?: Date;
    manifests?: Row[];
    race?: boolean;
  } = {},
) {
  const db = {
    revocations: [...(opts.revocations ?? [])],
    fence:
      opts.fence === undefined
        ? {
            target_key: T,
            generation: 3n,
            last_transition_at: new Date('2026-06-01Z'),
          }
        : opts.fence,
    manifests: opts.manifests ?? [
      {
        manifest_digest: ART,
        kind: 'ARTIFACT',
        artifact_manifest_digest: null,
        receipt: { signer_key_ids: [victim.key_id] },
      },
      {
        manifest_digest: P_DIRECT,
        kind: 'PROFILE',
        artifact_manifest_digest: sha256Digest('a2'),
        receipt: { signer_key_ids: [victim.key_id] },
      },
      {
        manifest_digest: P_VIA_ART,
        kind: 'PROFILE',
        artifact_manifest_digest: ART,
        receipt: { signer_key_ids: ['someone-else'] },
      },
      {
        manifest_digest: P_OTHER,
        kind: 'PROFILE',
        artifact_manifest_digest: sha256Digest('a2'),
        receipt: { signer_key_ids: ['someone-else'] },
      },
      {
        manifest_digest: P_DONE,
        kind: 'PROFILE',
        artifact_manifest_digest: ART,
        receipt: { signer_key_ids: [victim.key_id] },
      },
    ],
    activations: new Map<string, Row>([
      [
        P_DIRECT,
        {
          manifest_digest: P_DIRECT,
          target_key: T,
          state: 'ENABLED',
          row_version: 4,
        },
      ],
      [
        P_VIA_ART,
        {
          manifest_digest: P_VIA_ART,
          target_key: T,
          state: 'STAGED',
          row_version: 2,
        },
      ],
      [
        P_OTHER,
        {
          manifest_digest: P_OTHER,
          target_key: T,
          state: 'STAGED',
          row_version: 1,
        },
      ],
      [
        P_DONE,
        {
          manifest_digest: P_DONE,
          target_key: T,
          state: 'SUPERSEDED',
          row_version: 9,
        },
      ],
    ]),
    audit: [] as Row[],
  };
  const signedBy = (m: Row, key: unknown) =>
    (m.receipt as { signer_key_ids: string[] }).signer_key_ids.includes(
      String(key),
    );
  type Where = {
    kind: string;
    receipt?: { array_contains: string[] };
    OR?: [
      { receipt: { array_contains: string[] } },
      { artifact_manifest_digest: { in: string[] } },
    ];
  };
  const models = {
    release_authority_key_revocations: {
      findUnique: async ({ where }: { where: { idempotency_key: string } }) =>
        db.revocations.find(
          (r) => r.idempotency_key === where.idempotency_key,
        ) ?? null,
      findMany: async () => db.revocations.map((r) => ({ key_id: r.key_id })),
      create: async ({ data }: { data: Row }) => {
        db.revocations.push(data);
        return data;
      },
    },
    release_authority_fences: {
      findUnique: async () => (db.fence ? { ...db.fence } : null),
      create: async ({ data }: { data: Row }) => {
        db.fence = { ...data };
        return { ...data };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { generation: bigint };
        data: Row;
      }) => {
        if (!db.fence || opts.race || db.fence.generation !== where.generation)
          return { count: 0 };
        Object.assign(db.fence, data);
        return { count: 1 };
      },
    },
    release_authority_manifests: {
      findMany: async ({ where }: { where: Where }) =>
        db.manifests.filter(
          (m) =>
            m.kind === where.kind &&
            (where.receipt
              ? signedBy(m, where.receipt.array_contains[0])
              : signedBy(m, where.OR?.[0].receipt.array_contains[0]) ||
                (where.OR?.[1].artifact_manifest_digest.in ?? []).includes(
                  String(m.artifact_manifest_digest),
                )),
        ),
    },
    release_authority_activations: {
      findMany: async ({
        where,
      }: {
        where: { manifest_digest: { in: string[] } };
      }) =>
        where.manifest_digest.in.flatMap((d) =>
          db.activations.has(d) ? [{ ...db.activations.get(d) }] : [],
        ),
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const a = db.activations.get(String(where.manifest_digest));
        if (
          !a ||
          a.state !== where.state ||
          a.row_version !== where.row_version
        )
          return { count: 0 };
        Object.assign(a, {
          state: data.state,
          row_version: Number(a.row_version) + 1,
          last_audit_id: data.last_audit_id,
        });
        return { count: 1 };
      },
    },
    release_authority_audit: {
      create: async ({ data }: { data: Row }) => {
        const row = { ...data, id: `audit-${db.audit.length}` };
        db.audit.push(row);
        return row;
      },
    },
  };
  // A real client whose every used delegate is replaced: no query can reach a database.
  const tx = new PrismaService();
  jest
    .spyOn(tx, '$queryRaw')
    .mockImplementation(async () => [
      { now: opts.now ?? new Date('2026-06-02Z') },
    ]);
  for (const [model, methods] of Object.entries(models))
    for (const [method, impl] of Object.entries(methods))
      stubDelegateMethod(Reflect.get(tx, model), method, impl);
  return { db, tx };
}

/** Repository pattern: a prototype-only client whose transaction runs the fake. */
function transactingClient(tx: PrismaService) {
  const client: PrismaService = Object.create(PrismaService.prototype);
  const run = jest
    .spyOn(client, '$transaction')
    .mockImplementation(async (fn: unknown) => {
      if (typeof fn !== 'function')
        throw new Error('interactive transactions only');
      return fn(tx);
    });
  return { client, run };
}
const known = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(code, {
    code,
    clientVersion: 'test',
  });

describe('ADR007 D-CP-7 key revocation', () => {
  it('revokes the key and moves every non-terminal dependent profile to REVOKED with one fence step', async () => {
    const { db, tx } = fakeTx();
    const r = await commitRevocation(tx, doc(), ctx, 'operator-1');
    expect(r).toMatchObject({
      outcome: 'COMMITTED',
      generation: 4n,
      revoked_artifacts: [ART],
    });
    expect(r.outcome === 'COMMITTED' && [...r.revoked_profiles].sort()).toEqual(
      [P_DIRECT, P_VIA_ART].sort(),
    );
    expect(db.activations.get(P_DIRECT)).toMatchObject({
      state: 'REVOKED',
      row_version: 5,
    });
    expect(db.activations.get(P_VIA_ART)).toMatchObject({
      state: 'REVOKED',
      row_version: 3,
    });
    expect(db.activations.get(P_OTHER)).toMatchObject({
      state: 'STAGED',
      row_version: 1,
    });
    expect(db.activations.get(P_DONE)).toMatchObject({
      state: 'SUPERSEDED',
      row_version: 9,
    });
    expect(db.fence).toMatchObject({
      generation: 4n,
      last_transition_at: new Date('2026-06-02Z'),
    });
    expect(db.revocations).toEqual([
      expect.objectContaining({
        key_id: victim.key_id,
        reason: 'COMPROMISED',
        generation: 4n,
        signer_key_ids: [root.key_id],
        revoked_at: new Date('2026-06-02Z'),
        actor_ref: 'operator-1',
        document_digest: sha256Digest(doc()),
      }),
    ]);
    expect(
      db.audit.map((a) => [
        a.manifest_digest,
        a.from_state,
        a.to_state,
        a.generation,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [P_DIRECT, 'ENABLED', 'REVOKED', 4n],
        [P_VIA_ART, 'STAGED', 'REVOKED', 4n],
      ]),
    );
    expect(new Set(db.audit.map((a) => a.intent_id)).size).toBe(2);
  });

  it('a replay of the same document returns the same result and writes nothing', async () => {
    const { db, tx } = fakeTx();
    const first = await commitRevocation(tx, doc(), ctx, 'operator-1');
    const again = await commitRevocation(tx, doc(), ctx, 'operator-1');
    expect(again).toEqual({ ...first, outcome: 'REPLAYED' });
    expect(db.audit).toHaveLength(2);
    expect(db.fence).toMatchObject({ generation: 4n });
  });

  it('a different document under the same idempotency key is a conflict and writes nothing', async () => {
    const { db, tx } = fakeTx();
    await commitRevocation(tx, doc(), ctx, 'operator-1');
    expect(
      await commitRevocation(tx, doc({ reason: 'RETIRED' }), ctx, 'operator-1'),
    ).toEqual({ outcome: 'REFUSED', code: 'IDEMPOTENCY_CONFLICT' });
    expect(db.revocations).toHaveLength(1);
    expect(db.audit).toHaveLength(2);
  });

  it.each([
    ['an online owner key', () => doc({}, [online])],
    ['the revoked key itself', () => doc({}, [victim])],
    ['no signer', () => doc({}, [])],
  ])(
    'refuses a revocation signed by %s (D-CP-4 root class only)',
    async (_name, make) => {
      const { db, tx } = fakeTx();
      expect(
        await commitRevocation(tx, make(), ctx, 'operator-1'),
      ).toMatchObject({ outcome: 'REFUSED', code: 'ROOT_SIGNATURE_REQUIRED' });
      expect(db.revocations).toHaveLength(0);
      expect(db.fence).toMatchObject({ generation: 3n });
    },
  );

  it('a root key revoked at runtime for the target signs nothing more', async () => {
    const { tx } = fakeTx({
      revocations: [
        {
          key_id: root.key_id,
          idempotency_key: 'earlier',
          document_digest: sha256Digest('x'),
        },
      ],
    });
    expect(await commitRevocation(tx, doc(), ctx, 'operator-1')).toMatchObject({
      outcome: 'REFUSED',
      code: 'ROOT_SIGNATURE_REQUIRED',
    });
  });

  it('refuses an already revoked key and a key the boot policy does not name', async () => {
    const { tx } = fakeTx({
      revocations: [
        {
          key_id: victim.key_id,
          idempotency_key: 'earlier',
          document_digest: sha256Digest('x'),
        },
      ],
    });
    expect(await commitRevocation(tx, doc(), ctx, 'operator-1')).toEqual({
      outcome: 'REFUSED',
      code: 'KEY_ALREADY_REVOKED',
    });
    const fresh = fakeTx();
    expect(
      await commitRevocation(
        fresh.tx,
        doc({ revoked_key_id: 'never-installed' }),
        ctx,
        'operator-1',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'KEY_UNKNOWN' });
  });

  it('refuses a stale expected fence and a database clock behind the fence', async () => {
    const { db, tx } = fakeTx();
    expect(
      await commitRevocation(tx, doc({ expected_fence: 2 }), ctx, 'operator-1'),
    ).toEqual({ outcome: 'REFUSED', code: 'FENCE_STALE' });
    const behind = fakeTx({ now: new Date('2026-05-01Z') });
    expect(await commitRevocation(behind.tx, doc(), ctx, 'operator-1')).toEqual(
      { outcome: 'REFUSED', code: 'CLOCK_ROLLBACK' },
    );
    expect(db.revocations).toHaveLength(0);
  });

  it.each([
    [
      'a caller-supplied effective time',
      { effective_at: '2026-01-01T00:00:00Z' },
      'body:UNKNOWN_FIELD:effective_at',
    ],
    [
      'another target',
      { target_key: 'vercel:p:production' },
      'TARGET_NOT_BOUND',
    ],
    ['an unknown reason', { reason: 'BORED' }, 'REASON_INVALID'],
    ['a fractional fence', { expected_fence: 1.5 }, 'EXPECTED_FENCE_INVALID'],
    [
      'a missing idempotency key',
      { idempotency_key: '' },
      'IDEMPOTENCY_KEY_INVALID',
    ],
  ])('refuses a document with %s', async (_name, overrides, finding) => {
    const { db, tx } = fakeTx();
    const r = await commitRevocation(tx, doc(overrides), ctx, 'operator-1');
    expect(r).toMatchObject({ outcome: 'REFUSED', code: 'DOCUMENT_INVALID' });
    expect(r.outcome === 'REFUSED' && r.findings).toContain(finding);
    expect(db.revocations).toHaveLength(0);
  });

  it('refuses rather than truncates a dependent set over the ceiling', async () => {
    const manifests = Array.from(
      { length: REVOCATION_DEPENDENT_CEILING + 1 },
      (_, i) => ({
        manifest_digest: sha256Digest(`a${i}`),
        kind: 'ARTIFACT',
        artifact_manifest_digest: null,
        receipt: { signer_key_ids: [victim.key_id] },
      }),
    );
    const { db, tx } = fakeTx({ manifests });
    expect(await commitRevocation(tx, doc(), ctx, 'operator-1')).toEqual({
      outcome: 'REFUSED',
      code: 'REVOCATION_TOO_LARGE',
    });
    expect(db.revocations).toHaveLength(0);
  });

  it('a concurrent fence step makes the transaction throw so it rolls back', async () => {
    const { tx } = fakeTx({ race: true });
    await expect(
      commitRevocation(tx, doc(), ctx, 'operator-1'),
    ).rejects.toThrow('CAS_CONFLICT');
  });

  it('with no fence yet, expected fence 0 creates it and advances it once', async () => {
    const { db, tx } = fakeTx({ fence: null });
    expect(
      await commitRevocation(tx, doc({ expected_fence: 0 }), ctx, 'operator-1'),
    ).toMatchObject({ outcome: 'COMMITTED', generation: 1n });
    expect(db.fence).toMatchObject({ generation: 1n });
  });

  it('a widening receipt signed by a root key revoked at runtime is refused before any write', async () => {
    const prisma = new PrismaService();
    const M = sha256Digest('profile');
    jest
      .spyOn(prisma.release_authority_activations, 'findUnique')
      .mockResolvedValue({
        manifest_digest: M,
        target_key: T,
        cohort_id: null,
        state: 'DISABLED',
        row_version: 1,
        last_audit_id: 'a',
        updated_at: ctx.now,
      });
    jest
      .spyOn(prisma.release_authority_fences, 'findUnique')
      .mockResolvedValue({
        target_key: T,
        generation: 1n,
        last_transition_at: ctx.now,
        max_enabled_sequence: 0n,
        last_xact: null,
      });
    jest
      .spyOn(prisma.release_authority_manifests, 'findUnique')
      .mockResolvedValue(null);
    jest
      .spyOn(prisma, '$queryRaw')
      .mockResolvedValue([{ now: new Date('2026-06-02Z') }]);
    const revoked = stubDelegateMethod(
      prisma.release_authority_key_revocations,
      'findMany',
    );
    const write = jest
      .spyOn(prisma.release_authority_audit, 'create')
      .mockRejectedValue(new Error('WRITE_TRAP'));
    const req = {
      target_key: T,
      manifest_digest: M,
      from: 'DISABLED' as const,
      to: 'STAGED' as const,
      expected_row_version: 1,
      intent_id: 'i1',
      request_id: 'r1',
      actor_ref: 'owner',
    };
    const signed = {
      ...req,
      owner_receipt: ownerReceipt(root, {
        target_key: T,
        manifest_digest: M,
        from: 'DISABLED',
        to: 'STAGED',
        intent_id: 'i1',
      }),
    };
    revoked.mockResolvedValueOnce([]);
    await expect(
      commitTransition(prisma, signed, 'digest', ctx.policy),
    ).rejects.toThrow('WRITE_TRAP');
    revoked.mockResolvedValueOnce([{ key_id: root.key_id }]);
    await expect(
      commitTransition(prisma, signed, 'digest', ctx.policy),
    ).rejects.toThrow('OWNER_RECEIPT_REQUIRED');
    expect(write).toHaveBeenCalledTimes(1);
  });
});

describe('ADR007 D-CP-7 revoke-key ingress and durability', () => {
  const session = (
    overrides: Partial<OperatorSession> = {},
  ): OperatorSession => ({
    principal: 'operator-1',
    owner: false,
    platform_operator: true,
    mfa_stepped_up: true,
    channel: 'OPERATOR',
    csrf_verified: false,
    rate_limit_allowed: true,
    idempotency_key: 'revoke-1',
    evidence_digest: sha256Digest(doc()),
    ...overrides,
  });
  function service(s: OperatorSession | null) {
    const effects = {
      revokeKey: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
    };
    const none = jest.fn();
    const svc = new ReleaseAuthorityControlService(
      { admitArtifact: none, admitProfile: none },
      { transition: none, lookupIntent: none },
      {
        session: async () => s,
        context: async () => ctx,
        consume: async () => true,
      },
      effects,
    );
    return { svc, effects };
  }

  it('passes the exact document, verified context and session principal, never a caller actor', async () => {
    const bytes = doc();
    const { svc, effects } = service(session());
    expect(await svc.revokeKey('ref', bytes)).toEqual({
      outcome: 'UNAVAILABLE',
    });
    expect(effects.revokeKey).toHaveBeenCalledWith(
      bytes,
      ctx,
      'operator-1',
      expect.any(Function),
    );
  });

  it.each([
    [
      'an idempotency key not bound to the document',
      { idempotency_key: 'other' },
    ],
    [
      'a digest of different evidence',
      { evidence_digest: sha256Digest('other') },
    ],
    ['no MFA step-up', { mfa_stepped_up: false }],
  ])('refuses %s before any effect', async (_name, overrides) => {
    const { svc, effects } = service(session(overrides));
    expect(await svc.revokeKey('ref', doc())).toEqual({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
    expect(effects.revokeKey).not.toHaveBeenCalled();
  });

  it('a session alone with an unparseable document never reaches the effect', async () => {
    const { svc, effects } = service(
      session({ evidence_digest: sha256Digest('not json') }),
    );
    expect((await svc.revokeKey('ref', 'not json')).outcome).toBe('REFUSED');
    expect(effects.revokeKey).not.toHaveBeenCalled();
  });

  it('maps rolled-back races to a replay or refusal, and an unproven commit to INDETERMINATE', async () => {
    const { db, tx } = fakeTx();
    const { client, run } = transactingClient(tx);
    const store = new ReleaseAuthorityControlStore(client);
    const committed = await store.revokeKey(doc(), ctx, 'operator-1');
    expect(committed.outcome).toBe('COMMITTED');
    run.mockRejectedValueOnce(known('P2034'));
    expect(await store.revokeKey(doc(), ctx, 'operator-1')).toEqual({
      ...committed,
      outcome: 'REPLAYED',
    });
    run.mockRejectedValueOnce(known('P2002'));
    expect(
      await store.revokeKey(
        doc({ idempotency_key: 'revoke-2' }),
        ctx,
        'operator-1',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'KEY_ALREADY_REVOKED' });
    run.mockRejectedValueOnce(known('P1001'));
    expect(
      await store.revokeKey(
        doc({ idempotency_key: 'revoke-3' }),
        ctx,
        'operator-1',
      ),
    ).toEqual({ outcome: 'UNAVAILABLE' });
    run
      .mockRejectedValueOnce(new Error('connection reset after COMMIT'))
      .mockRejectedValueOnce(new Error('still down'));
    expect(
      await store.revokeKey(
        doc({ idempotency_key: 'revoke-4' }),
        ctx,
        'operator-1',
      ),
    ).toEqual({
      outcome: 'INDETERMINATE',
      evidence_digest: sha256Digest(doc({ idempotency_key: 'revoke-4' })),
    });
    run.mockRejectedValueOnce(new Error('connection reset after COMMIT'));
    expect(await store.revokeKey(doc(), ctx, 'operator-1')).toEqual({
      ...committed,
      outcome: 'REPLAYED',
    });
    const raced = fakeTx({ race: true });
    expect(
      await new ReleaseAuthorityControlStore(
        transactingClient(raced.tx).client,
      ).revokeKey(doc(), ctx, 'operator-1'),
    ).toEqual({ outcome: 'REFUSED', code: 'CAS_CONFLICT' });
    expect(db.revocations).toHaveLength(1);
  });
});
