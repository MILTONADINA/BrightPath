/**
 * RELEASE-AUTH-AC-003 (INV-AUTHZ-042): exact state machine through the durable
 * store. Database-level CAS/fence/append-only/terminal guarantees are proved
 * against real Postgres in
 * supabase/migrations/tests/release_authority_control_plane.test.mjs; this
 * suite proves the store's decisions, identifiers and lost-response handling.
 */
import { Prisma } from '@prisma/client';
import { responseFixture } from './testing/response-evidence.fixtures';
import {
  RELEASE_ACTIVATION_EDGES,
  RELEASE_ACTIVATION_STATES,
  type ReleaseActivationState,
} from '../release-activation/release-activation-states';
import type { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { requiresOwnerReceipt } from './owner-receipt.helper';
import {
  ownerReceipt,
  manifestDigest,
  signEnvelope,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import {
  decideTransition,
  isPreCommitFailure,
  transitionIdempotencyKey,
  type TransitionRequest,
} from './release-authority-transition.helper';

const T = 'self-hosted:test-instance-1:local-test';
const BASELINE = responseFixture();
const M = manifestDigest(BASELINE.body);

const owner = testSigner('owner-1');
const stranger = testSigner('stranger-1');
const POLICY = testPolicy([
  {
    signer: owner,
    roles: [
      'ARTIFACT_SIGNER',
      'PROFILE_SIGNER',
      'OWNER_APPROVER',
      'RECOVERY_ROOT',
    ],
  },
]);

type FakeOpts = {
  cohort?: string | null;
  failCommit?: Error;
  concurrentWinner?: boolean;
  dbNow?: Date;
  sequence?: bigint;
  maxEnabled?: bigint;
  revokedKeys?: { key_id: string }[];
};
function fakePrisma(state: ReleaseActivationState, opts: FakeOpts = {}) {
  const db = {
    activation: {
      manifest_digest: M,
      target_key: T,
      cohort_id: opts.cohort ?? null,
      state,
      row_version: 1,
      last_audit_id: 'a0',
    },
    fence: {
      target_key: T,
      generation: 0n,
      last_transition_at: new Date('2026-06-01T00:00:00Z'),
      max_enabled_sequence: opts.maxEnabled ?? 0n,
    },
    audit: [] as Record<string, unknown>[],
  };
  const tx = {
    // The authoritative (database) clock.
    $queryRaw: async () => [
      { now: opts.dbNow ?? new Date('2026-06-02T00:00:00Z') },
    ],
    release_authority_manifests: {
      findUnique: async () => ({
        manifest_digest: M,
        manifest_bytes: signEnvelope(BASELINE.body, [owner]),
        sequence: opts.sequence ?? 1n,
      }),
    },
    release_authority_activations: {
      findUnique: async () => ({ ...db.activation }),
      updateMany: async ({
        where,
        data,
      }: {
        where: { state: string; row_version: number };
        data: { state: ReleaseActivationState; last_audit_id: string };
      }) => {
        // A concurrent winner committed between this transaction's read and its write.
        if (opts.concurrentWinner) db.activation.row_version += 1;
        if (
          db.activation.state !== where.state ||
          db.activation.row_version !== where.row_version
        )
          return { count: 0 };
        Object.assign(db.activation, {
          state: data.state,
          row_version: db.activation.row_version + 1,
          last_audit_id: data.last_audit_id,
        });
        return { count: 1 };
      },
    },
    release_authority_fences: {
      findUnique: async () => ({ ...db.fence }),
      updateMany: async ({
        where,
        data,
      }: {
        where: { generation: bigint };
        data: {
          generation: bigint;
          last_transition_at: Date;
          max_enabled_sequence: bigint;
        };
      }) => {
        if (db.fence.generation !== where.generation) return { count: 0 };
        Object.assign(db.fence, data);
        return { count: 1 };
      },
    },
    // D-CP-7: keys revoked at runtime for the target (none unless a test says so).
    release_authority_key_revocations: {
      findMany: async () => opts.revokedKeys ?? [],
    },
    release_authority_audit: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          ...data,
          id: `a${db.audit.length + 1}`,
          action: 'TRANSITION',
        };
        db.audit.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { intent_id: string } }) =>
        db.audit.find((a) => a.intent_id === where.intent_id) ?? null,
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      const snapshot = structuredClone({
        activation: db.activation,
        fence: db.fence,
        audit: db.audit,
      });
      try {
        const result = await fn(tx);
        if (opts.failCommit) throw opts.failCommit;
        return result;
      } catch (error) {
        Object.assign(db, snapshot); // rollback
        throw error;
      }
    },
  };
  return {
    db,
    store: new ReleaseAuthorityStore(prisma as unknown as PrismaService),
  };
}

const request = (
  from: ReleaseActivationState,
  to: ReleaseActivationState,
  extra: Partial<TransitionRequest> = {},
): TransitionRequest => ({
  target_key: T,
  manifest_digest: M,
  from,
  to,
  expected_row_version: 1,
  intent_id: `intent-${from}-${to}`,
  request_id: 'req-1',
  actor_ref: 'owner',
  owner_receipt: requiresOwnerReceipt(from, to)
    ? ownerReceipt(owner, {
        target_key: T,
        manifest_digest: M,
        from,
        to,
        intent_id: extra.intent_id ?? `intent-${from}-${to}`,
      })
    : null,
  ...extra,
});
const transition = (store: ReleaseAuthorityStore, req: TransitionRequest) =>
  store.transition(req, POLICY, BASELINE.contract);

describe('RELEASE-AUTH-AC-003 exact state machine', () => {
  it('INV-SEC-265 re-verifies ENABLE using only the exact scope contract in an installed set', async () => {
    const other = {
      ...BASELINE.contract,
      scope: {
        kind: 'SCHOOL' as const,
        tenant_id: 'tenant-1',
        leaf_school_id: 'school-1',
      },
    };
    const installed = {
      schema: 'brightpath.profile-admission-contract-set.v1' as const,
      contracts: [other, BASELINE.contract],
    };
    const admitted = fakePrisma('STAGED');
    await expect(
      admitted.store.transition(
        request('STAGED', 'ENABLED'),
        POLICY,
        installed,
      ),
    ).resolves.toMatchObject({ outcome: 'COMMITTED', state: 'ENABLED' });
    const absent = fakePrisma('STAGED');
    await expect(
      absent.store.transition(request('STAGED', 'ENABLED'), POLICY, {
        ...installed,
        contracts: [other],
      }),
    ).resolves.toEqual({ outcome: 'REFUSED', code: 'TAGGED_SCOPE_MISMATCH' });
    expect(absent.db.activation.state).toBe('STAGED');
    expect(absent.db.fence.generation).toBe(0n);
    expect(absent.db.audit).toEqual([]);
    const borrowing = fakePrisma('STAGED');
    await expect(
      borrowing.store.transition(request('STAGED', 'ENABLED'), POLICY, {
        ...installed,
        contracts: [other, { ...BASELINE.contract, evidence: {} }],
      }),
    ).resolves.toEqual({ outcome: 'REFUSED', code: 'FORBIDDEN_EDGE' });
    expect(borrowing.db.audit).toEqual([]);
  });
  const pairs = RELEASE_ACTIVATION_STATES.flatMap((from) =>
    RELEASE_ACTIVATION_STATES.map((to) => [from, to] as const),
  );

  it.each(pairs)(
    '%s -> %s commits only when it is an ADR-007 edge',
    async (from, to) => {
      const { store, db } = fakePrisma(from);
      const allowed = (
        RELEASE_ACTIVATION_EDGES[from] as readonly string[]
      ).includes(to);
      const outcome = await transition(store, request(from, to));
      expect(outcome.outcome).toBe(allowed ? 'COMMITTED' : 'REFUSED');
      if (allowed) {
        expect(outcome).toEqual(
          expect.objectContaining({
            outcome: 'COMMITTED',
            state: to,
            generation: 1n,
          }),
        );
        expect(db.fence.generation).toBe(1n);
        expect(db.audit).toHaveLength(1);
      } else {
        expect(outcome.outcome).toBe('REFUSED');
        expect(db.activation.state).toBe(from);
        expect(db.fence.generation).toBe(0n);
        expect(db.audit).toHaveLength(0);
      }
    },
  );

  it('refuses an unknown state and a cohort move onto the baseline', () => {
    expect(decideTransition('NOPE', 'ENABLED', null)).toBe('FORBIDDEN_EDGE');
    expect(decideTransition('STAGED', 'ENABLED', 'pilot')).toBe(
      'COHORT_CANNOT_BE_BASELINE',
    );
  });

  it('maps serialization and unique failures raised before commit', () => {
    const known = (code: string) =>
      new Prisma.PrismaClientKnownRequestError('x', {
        code,
        clientVersion: 'test',
      });
    expect(isPreCommitFailure(known('P2034'))).toBe('CAS_CONFLICT');
    expect(isPreCommitFailure(known('P2002'))).toBe('INTENT_CONFLICT');
    expect(isPreCommitFailure(known('P2024'))).toBe('UNAVAILABLE');
    expect(isPreCommitFailure(new Error('other'))).toBeNull();
  });

  it('terminal states report TERMINAL_STATE (never resurrected)', () => {
    for (const terminal of ['REVOKED', 'EXPIRED', 'SUPERSEDED'] as const) {
      expect(decideTransition(terminal, 'ENABLED', null)).toBe(
        'TERMINAL_STATE',
      );
    }
  });

  it('a cohort manifest cannot become the ENABLED baseline', async () => {
    const { store } = fakePrisma('STAGED', { cohort: 'pilot' });
    expect(await transition(store, request('STAGED', 'ENABLED'))).toEqual({
      outcome: 'REFUSED',
      code: 'COHORT_CANNOT_BE_BASELINE',
    });
  });

  it('a stale expected row_version is a CAS conflict and changes nothing', async () => {
    const { store, db } = fakePrisma('DISABLED');
    expect(
      await transition(
        store,
        request('DISABLED', 'STAGED', { expected_row_version: 7 }),
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'CAS_CONFLICT' });
    expect(db.audit).toHaveLength(0);
  });

  it('a concurrent winner between read and write is a CAS conflict and the loser rolls back', async () => {
    const { store, db } = fakePrisma('DISABLED', { concurrentWinner: true });
    expect(await transition(store, request('DISABLED', 'STAGED'))).toEqual({
      outcome: 'REFUSED',
      code: 'CAS_CONFLICT',
    });
    expect(db.audit).toHaveLength(0);
    expect(db.fence.generation).toBe(0n);
  });

  it('a clock earlier than the last committed transition is refused', async () => {
    const { store } = fakePrisma('DISABLED', {
      dbNow: new Date('2026-05-01T00:00:00Z'),
    });
    expect(await transition(store, request('DISABLED', 'STAGED'))).toEqual({
      outcome: 'REFUSED',
      code: 'CLOCK_ROLLBACK',
    });
  });

  it('a lost response replays by intent with the same effect identity, never a second commit', async () => {
    const { store, db } = fakePrisma('DISABLED');
    const first = await transition(store, request('DISABLED', 'STAGED'));
    const retry = await transition(
      store,
      request('DISABLED', 'STAGED', { request_id: 'req-2' }),
    );
    expect(retry).toEqual({ ...first, outcome: 'REPLAYED' });
    expect(db.audit).toHaveLength(1);
    expect(db.fence.generation).toBe(1n);
  });

  it('reusing an intent for a different request is an intent conflict', async () => {
    const { store } = fakePrisma('DISABLED');
    await transition(
      store,
      request('DISABLED', 'STAGED', { intent_id: 'shared' }),
    );
    expect(
      await transition(
        store,
        request('STAGED', 'ENABLED', {
          intent_id: 'shared',
          expected_row_version: 2,
        }),
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'INTENT_CONFLICT' });
  });

  it('D-CP-6 another principal cannot replay an existing transition intent', async () => {
    const { store, db } = fakePrisma('DISABLED');
    await transition(store, request('DISABLED', 'STAGED'));
    expect(
      await transition(
        store,
        request('DISABLED', 'STAGED', { actor_ref: 'another-principal' }),
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'INTENT_CONFLICT' });
    expect(db.audit).toHaveLength(1);
    expect(db.fence.generation).toBe(1n);
  });

  it('a database error before commit is UNAVAILABLE and invents no effect identity', async () => {
    const preCommit = new Prisma.PrismaClientKnownRequestError('down', {
      code: 'P1001',
      clientVersion: 'test',
    });
    const { store, db } = fakePrisma('DISABLED', { failCommit: preCommit });
    expect(await transition(store, request('DISABLED', 'STAGED'))).toEqual({
      outcome: 'UNAVAILABLE',
    });
    expect(db.audit).toHaveLength(0);
  });

  it('an unclassifiable failure with no visible commit is INDETERMINATE and names the intent', async () => {
    const { store } = fakePrisma('DISABLED', {
      failCommit: new Error('connection reset during COMMIT'),
    });
    expect(await transition(store, request('DISABLED', 'STAGED'))).toEqual({
      outcome: 'INDETERMINATE',
      intent_id: 'intent-DISABLED-STAGED',
    });
  });

  it('identifier namespaces stay disjoint: the idempotency key is none of intent/request/effect', async () => {
    const { store } = fakePrisma('DISABLED');
    const req = request('DISABLED', 'STAGED');
    const outcome = await transition(store, req);
    const key = transitionIdempotencyKey(req);
    expect([
      req.intent_id,
      req.request_id,
      'effect_id' in outcome ? outcome.effect_id : '',
    ]).not.toContain(key);
    expect(
      transitionIdempotencyKey({ ...req, actor_ref: 'someone-else' }),
    ).not.toBe(key);
  });
});

describe('RA-REV-F4 widening needs a verified owner receipt; actor_ref never authorizes', () => {
  const widening = [
    ['DISABLED', 'STAGED'],
    ['STAGED', 'ENABLED'],
    ['SUSPENDED', 'ENABLED'],
  ] as const;

  it.each(widening)(
    'D-CP-4 online OWNER_APPROVER cannot widen %s -> %s',
    async (from, to) => {
      const { store, db } = fakePrisma(from);
      const online = testPolicy([{ signer: owner, roles: ['OWNER_APPROVER'] }]);
      expect(await store.transition(request(from, to), online)).toEqual({
        outcome: 'REFUSED',
        code: 'OWNER_RECEIPT_REQUIRED',
      });
      expect(db.audit).toHaveLength(0);
      expect(db.fence.generation).toBe(0n);
    },
  );

  it.each(widening)(
    'RA-REV-F4-missing %s -> %s without a receipt is refused and writes nothing',
    async (from, to) => {
      const { store, db } = fakePrisma(from);
      expect(
        await transition(
          store,
          request(from, to, { owner_receipt: null, actor_ref: 'owner' }),
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'OWNER_RECEIPT_REQUIRED' });
      expect(db.audit).toHaveLength(0);
      expect(db.fence.generation).toBe(0n);
    },
  );

  it.each(widening)(
    'RA-REV-F4-forged %s -> %s with a receipt from a key outside the boot policy is refused',
    async (from, to) => {
      const { store } = fakePrisma(from);
      const forged = ownerReceipt(stranger, {
        target_key: T,
        manifest_digest: M,
        from,
        to,
        intent_id: `intent-${from}-${to}`,
      });
      expect(
        await transition(store, request(from, to, { owner_receipt: forged })),
      ).toEqual({ outcome: 'REFUSED', code: 'OWNER_RECEIPT_REQUIRED' });
    },
  );

  it('RA-REV-F4-binding a receipt for another edge, manifest, intent or an expired window is refused', async () => {
    const base = {
      target_key: T,
      manifest_digest: M,
      from: 'STAGED',
      to: 'ENABLED',
      intent_id: 'intent-STAGED-ENABLED',
    };
    const bad = [
      ownerReceipt(owner, { ...base, from: 'DISABLED', to: 'STAGED' }),
      ownerReceipt(owner, {
        ...base,
        manifest_digest: `sha256:${'c'.repeat(64)}`,
      }),
      ownerReceipt(owner, { ...base, intent_id: 'other' }),
      ownerReceipt(owner, base, {
        issued_at: '2026-01-01T00:00:00.000Z',
        expires_at: '2026-02-01T00:00:00.000Z',
      }),
      ownerReceipt(owner, { ...base, action: 'ANTI_ROLLBACK' }),
    ];
    for (const receipt of bad) {
      const { store } = fakePrisma('STAGED');
      expect(
        await transition(
          store,
          request('STAGED', 'ENABLED', { owner_receipt: receipt }),
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'OWNER_RECEIPT_REQUIRED' });
    }
  });

  it('RA-REV-F4-narrow disable, suspend and terminalize need no receipt', async () => {
    for (const [from, to] of [
      ['STAGED', 'DISABLED'],
      ['ENABLED', 'SUSPENDED'],
      ['ENABLED', 'REVOKED'],
    ] as const) {
      const { store, db } = fakePrisma(from);
      expect(
        (await transition(store, request(from, to, { owner_receipt: null })))
          .outcome,
      ).toBe('COMMITTED');
      expect(db.audit[0].owner_receipt_digest).toBeNull();
    }
  });

  it('RA-REV-F4-nopolicy without a verified boot policy nothing widens', async () => {
    const { store } = fakePrisma('STAGED');
    expect(await store.transition(request('STAGED', 'ENABLED'), null)).toEqual({
      outcome: 'REFUSED',
      code: 'OWNER_RECEIPT_REQUIRED',
    });
  });

  it('RA-REV-F4-audit a committed widening records the receipt digest', async () => {
    const { store, db } = fakePrisma('STAGED');
    expect(
      (await transition(store, request('STAGED', 'ENABLED'))).outcome,
    ).toBe('COMMITTED');
    expect(db.audit[0].owner_receipt_digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});

describe('RA-REV-F5 anti-rollback from durable state', () => {
  it('D-CP-4 online ANTI_ROLLBACK cannot authorize recovery below the durable floor', async () => {
    const online = testSigner('online-owner');
    const policy = testPolicy([
      { signer: owner, roles: ['OWNER_APPROVER', 'RECOVERY_ROOT'] },
      { signer: online, roles: ['OWNER_APPROVER'] },
    ]);
    const { store, db } = fakePrisma('STAGED', {
      sequence: 4n,
      maxEnabled: 5n,
    });
    const approval = ownerReceipt(online, {
      action: 'ANTI_ROLLBACK',
      target_key: T,
      manifest_digest: M,
      from: 'STAGED',
      to: 'ENABLED',
      intent_id: 'intent-STAGED-ENABLED',
    });
    expect(
      await store.transition(
        request('STAGED', 'ENABLED', { anti_rollback_receipt: approval }),
        policy,
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'SEQUENCE_ROLLBACK' });
    expect(db.audit).toHaveLength(0);
    expect(db.fence.max_enabled_sequence).toBe(5n);
  });
  it('RA-REV-F5-lower enabling a sequence below the highest ever enabled is refused without approval', async () => {
    const { store, db } = fakePrisma('STAGED', {
      sequence: 4n,
      maxEnabled: 5n,
    });
    expect(await transition(store, request('STAGED', 'ENABLED'))).toEqual({
      outcome: 'REFUSED',
      code: 'SEQUENCE_ROLLBACK',
    });
    expect(db.fence.max_enabled_sequence).toBe(5n);
  });

  it('RA-REV-F5-approved a signed ANTI_ROLLBACK receipt permits it and the maximum never decreases', async () => {
    const { store, db } = fakePrisma('STAGED', {
      sequence: 4n,
      maxEnabled: 5n,
    });
    const approval = ownerReceipt(owner, {
      action: 'ANTI_ROLLBACK',
      target_key: T,
      manifest_digest: M,
      from: 'STAGED',
      to: 'ENABLED',
      intent_id: 'intent-STAGED-ENABLED',
    });
    expect(
      (
        await transition(
          store,
          request('STAGED', 'ENABLED', { anti_rollback_receipt: approval }),
        )
      ).outcome,
    ).toBe('COMMITTED');
    expect(db.fence.max_enabled_sequence).toBe(5n);
    expect(db.audit[0].anti_rollback_approved).toBe(true);
  });

  it('RA-REV-F5-raise enabling a higher sequence raises the durable maximum', async () => {
    const { store, db } = fakePrisma('STAGED', {
      sequence: 7n,
      maxEnabled: 5n,
    });
    expect(
      (await transition(store, request('STAGED', 'ENABLED'))).outcome,
    ).toBe('COMMITTED');
    expect(db.fence.max_enabled_sequence).toBe(7n);
  });
});
