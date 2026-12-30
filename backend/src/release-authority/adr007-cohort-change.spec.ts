/**
 * ADR-007 D-CP-8 cohort change: document and membership binding, server-side
 * D-CP-5 effective-authority classification, signer class by classification,
 * stale-revision refusal and atomic revision + fence + assignment writes
 * (unit level, in-memory transaction; the real-Postgres race battery is
 * adr007-control-plane-race.integration.spec.ts).
 */
import { PrismaService } from '../prisma/prisma.service';
import { stubDelegateMethod } from '../common/testing/stub-delegate-method.spec-helper';
import {
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  COHORT_ASSIGNMENT_CEILING,
  authorityOf,
  liveManifests,
} from './release-authority-cohort-authority.helper';
import {
  OPEN_ENDED_ASSIGNMENT,
  commitCohortChange,
} from './release-authority-cohort-change.helper';
import {
  COHORT_CHANGE_SCHEMA,
  cohortChangeIdempotencyKey,
} from './release-authority-control-document.helper';
import {
  ReleaseAuthorityControlService,
  type OperatorSession,
} from './release-authority-control.service';
import { classifyCohortAuthority } from './release-authority-widening.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  signEnvelope,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testSigner,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const root = testSigner('cohort-disposable-root');
const online = testSigner('cohort-disposable-online-owner');
const profiler = testSigner('cohort-disposable-profile-signer');
const ctx: AdmissionContext = {
  policy: testPolicy([
    { signer: root, roles: ['OWNER_APPROVER', 'RECOVERY_ROOT'] },
    { signer: online, roles: ['OWNER_APPROVER'] },
    { signer: profiler, roles: ['PROFILE_SIGNER'] },
  ]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const A = '10000000-0000-4000-8000-00000000000a';
const B = '10000000-0000-4000-8000-00000000000b';
const ART = sha256Digest('artifact');
const NOW = new Date('2026-06-02T00:00:00Z');
const membership = (...tenants: string[]) =>
  canonicalJson(tenants.sort().map((t) => ({ school_id: null, tenant_id: t })));
function doc(
  members: string,
  overrides: Record<string, unknown> = {},
  signers = [root],
) {
  return signEnvelope(
    {
      schema: COHORT_CHANGE_SCHEMA,
      target_key: T,
      cohort_id: 'pilot',
      expected_revision: 0,
      new_revision: 1,
      membership_digest: sha256Digest(members),
      ...overrides,
    },
    signers,
  );
}
/**
 * The target's ENABLED PUBLICATION baseline (the three only: ADR-007 section
 * 6, D10-3) and the STAGED pilot cohort profile (revision `rev`) serving
 * `cohortOps` plus the three.
 */
function profiles(cohortOps: string[], rev = 1) {
  const baseline = testBaselineBody(ART);
  const pilot = withPrePrincipalOps(
    testProfileBody(ART, {
      profile_manifest_id: 'pilot',
      sequence: 2,
      cohort: { cohort_id: 'pilot', revision: rev },
      enabled_operations: cohortOps,
    }),
  );
  const row = (body: typeof baseline, state: string) => ({
    activation: { manifest_digest: manifestDigest(body), target_key: T, state },
    manifest: {
      manifest_digest: manifestDigest(body),
      kind: 'PROFILE',
      cohort_id: body.cohort?.cohort_id ?? null,
      cohort_revision: body.cohort?.revision ?? null,
      effective_from: new Date(body.effective_from),
      effective_to: new Date(body.effective_to),
      enabled_operations: body.enabled_operations,
      sequence: BigInt(body.sequence),
      policy_digest: ctx.policy_digest,
      artifact_manifest_digest: ART,
      manifest_bytes: signEnvelope(body, [profiler]),
    },
  });
  return [row(baseline, 'ENABLED'), row(pilot, 'STAGED')];
}
const assigned = (
  tenant: string,
  cohort: string | null,
  revision: number,
  generation: number,
) => ({
  tenant_id: tenant,
  school_id: null,
  cohort_id: cohort,
  revision,
  generation,
  effective_from: new Date('2026-01-01Z'),
  effective_to: OPEN_ENDED_ASSIGNMENT,
});

type Row = Record<string, unknown>;
function fakeTx(
  opts: {
    live?: ReturnType<typeof profiles>;
    assignments?: Row[] | null;
    revisions?: Row[];
    revoked?: string[];
    race?: boolean;
    now?: Date;
  } = {},
) {
  const live = opts.live ?? profiles([TEST_OPS[0]]);
  const db = {
    fence: {
      target_key: T,
      generation: 5n,
      last_transition_at: new Date('2026-06-01Z'),
    } as Row,
    revisions: [...(opts.revisions ?? [])],
    written: [] as Row[],
  };
  const assignments =
    opts.assignments === null
      ? Array.from({ length: COHORT_ASSIGNMENT_CEILING + 1 }, (_, i) =>
          assigned(A, null, 1, i + 1),
        )
      : (opts.assignments ?? []);
  const models = {
    release_authority_cohort_revisions: {
      findUnique: async ({
        where,
      }: {
        where: { target_key_cohort_id_revision: Row };
      }) =>
        db.revisions.find(
          (r) => r.revision === where.target_key_cohort_id_revision.revision,
        ) ?? null,
      findFirst: async () =>
        [...db.revisions].sort(
          (a, b) => Number(b.revision) - Number(a.revision),
        )[0] ?? null,
      create: async ({ data }: { data: Row }) => {
        db.revisions.push(data);
        return data;
      },
    },
    release_authority_fences: {
      findUnique: async () => ({ ...db.fence }),
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        if (opts.race || db.fence.generation !== where.generation)
          return { count: 0 };
        Object.assign(db.fence, data);
        return { count: 1 };
      },
    },
    release_authority_activations: {
      findMany: async () => live.map((l) => l.activation),
    },
    release_authority_manifests: {
      findMany: async () => live.map((l) => l.manifest),
    },
    release_authority_key_revocations: {
      findMany: async () => (opts.revoked ?? []).map((key_id) => ({ key_id })),
    },
    release_authority_cohort_assignments: {
      createMany: async ({ data }: { data: Row[] }) => {
        db.written.push(...data);
        return { count: data.length };
      },
    },
  };
  const tx = new PrismaService();
  jest
    .spyOn(tx, '$queryRaw')
    .mockImplementation(async (sql: TemplateStringsArray) =>
      sql.join('?').includes('now()')
        ? [{ now: opts.now ?? NOW }]
        : assignments,
    );
  for (const [model, methods] of Object.entries(models))
    for (const [method, impl] of Object.entries(methods))
      stubDelegateMethod(Reflect.get(tx, model), method, impl);
  return { db, tx };
}

describe('ADR007 D-CP-8 cohort change', () => {
  it('adding a member to a staged cohort widens its effective authority (D-CP-5): an online owner key is refused; root commits and all writes share one fence step', async () => {
    const refused = fakeTx();
    expect(
      await commitCohortChange(
        refused.tx,
        doc(membership(A), {}, [online]),
        membership(A),
        ctx,
        'operator-1',
      ),
    ).toMatchObject({ outcome: 'REFUSED', code: 'ROOT_SIGNATURE_REQUIRED' });
    expect(refused.db.written).toEqual([]);
    expect(refused.db.fence).toMatchObject({ generation: 5n });
    const { db, tx } = fakeTx();
    const r = await commitCohortChange(
      tx,
      doc(membership(A), {}, [root]),
      membership(A),
      ctx,
      'operator-1',
    );
    expect(r).toMatchObject({
      outcome: 'COMMITTED',
      generation: 6n,
      revision: 1,
      classification: 'WIDENING',
    });
    expect(db.fence).toMatchObject({ generation: 6n, last_transition_at: NOW });
    expect(db.revisions).toEqual([
      expect.objectContaining({
        revision: 1,
        generation: 6n,
        signer_key_ids: [root.key_id],
        actor_ref: 'operator-1',
        membership_digest: sha256Digest(membership(A)),
        committed_at: NOW,
      }),
    ]);
    expect(db.written).toEqual([
      expect.objectContaining({
        tenant_id: A,
        school_id: null,
        cohort_id: 'pilot',
        revision: 1,
        generation: 6n,
        effective_from: NOW,
      }),
    ]);
  });

  it('removing a member is never an online-key act (D10-3): online refused, root accepted; falling back to the PUBLICATION baseline narrows', async () => {
    const opts = {
      live: profiles([TEST_OPS[0]], 2),
      assignments: [assigned(A, 'pilot', 2, 5)],
      revisions: [{ revision: 1 }, { revision: 2 }],
    };
    const change = { expected_revision: 2, new_revision: 3 };
    const refusedRun = fakeTx(opts);
    expect(
      await commitCohortChange(
        refusedRun.tx,
        doc(membership(), change, [online]),
        membership(),
        ctx,
        'operator-1',
      ),
    ).toMatchObject({ outcome: 'REFUSED', code: 'ROOT_SIGNATURE_REQUIRED' });
    expect(refusedRun.db.written).toEqual([]);
    expect(refusedRun.db.fence).toMatchObject({ generation: 5n });
    const { db, tx } = fakeTx(opts);
    expect(
      await commitCohortChange(
        tx,
        doc(membership(), change, [root]),
        membership(),
        ctx,
        'operator-1',
      ),
    ).toMatchObject({
      outcome: 'COMMITTED',
      classification: 'NARROWING_OR_EQUAL',
      revision: 3,
    });
    expect(db.written).toEqual([
      expect.objectContaining({ tenant_id: A, cohort_id: null, revision: 3 }),
    ]);
  });

  it('adding a member to a staged cohort wider than the baseline needs root; a runtime-revoked root does not count', async () => {
    const wide = profiles([TEST_OPS[0], TEST_OPS[1], TEST_OPS[2]]);
    expect(
      await commitCohortChange(
        fakeTx({ live: wide }).tx,
        doc(membership(A), {}, [online]),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ code: 'ROOT_SIGNATURE_REQUIRED' });
    expect(
      await commitCohortChange(
        fakeTx({ live: wide, revoked: [root.key_id] }).tx,
        doc(membership(A), {}, [root]),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ code: 'ROOT_SIGNATURE_REQUIRED' });
    expect(
      await commitCohortChange(
        fakeTx({ live: wide }).tx,
        doc(membership(A), {}, [root]),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ outcome: 'COMMITTED', classification: 'WIDENING' });
  });

  /** A is a pilot member at revision 1; the change steps the pilot to revision 2. */
  const revisionStep = {
    assignments: [assigned(A, 'pilot', 1, 5)],
    revisions: [{ revision: 1 }],
  };
  const step = { expected_revision: 1, new_revision: 2 };

  it('a pure-narrowing change still needs an owner signature; a session or a profile signer is never enough', async () => {
    expect(
      await commitCohortChange(
        fakeTx(revisionStep).tx,
        doc(membership(A), step, []),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ code: 'OWNER_SIGNATURE_REQUIRED' });
    expect(
      await commitCohortChange(
        fakeTx(revisionStep).tx,
        doc(membership(A), step, [profiler]),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ code: 'OWNER_SIGNATURE_REQUIRED' });
  });

  it('a staged replacement that removes an operation narrows: the online owner key commits the revision step, and the replacement serves a proper subset', async () => {
    const current = profiles([TEST_OPS[0], TEST_OPS[1]], 1);
    const { db, tx } = fakeTx({ ...revisionStep, live: current });
    expect(
      await commitCohortChange(
        tx,
        doc(membership(A), step, [online]),
        membership(A),
        ctx,
        'operator-1',
      ),
    ).toMatchObject({
      outcome: 'COMMITTED',
      classification: 'NARROWING_OR_EQUAL',
      revision: 2,
      generation: 6n,
    });
    expect(db.revisions).toEqual([
      { revision: 1 },
      expect.objectContaining({ revision: 2, signer_key_ids: [online.key_id] }),
    ]);
    expect(db.written).toEqual([
      expect.objectContaining({
        tenant_id: A,
        cohort_id: 'pilot',
        revision: 2,
      }),
    ]);
    // The replacement pilot (revision 2) lists one operation fewer.
    const scope = { tenant_id: A, school_id: null };
    const served = async (
      live: ReturnType<typeof profiles>,
      revision: number,
    ) =>
      authorityOf(
        [assigned(A, 'pilot', revision, 6)],
        scope,
        (await liveManifests(fakeTx({ live }).tx, T, NOW, ctx)) ?? [],
        ctx,
        T,
        NOW,
      );
    const before = await served(current, 1);
    const after = await served(profiles([TEST_OPS[0]], 2), 2);
    expect(before && after && [...after].every((g) => before.has(g))).toBe(
      true,
    );
    expect(after?.size).toBe((before?.size ?? 0) - 1);
    expect(
      classifyCohortAuthority(
        new Map([['A', before]]),
        new Map([['A', after]]),
      ),
    ).toBe('NARROWING_OR_EQUAL');
  });

  it('the three PRE_PRINCIPAL operations are served by the baseline to a member and a non-member alike (ADR-007 section 6 (i))', async () => {
    const live = (await liveManifests(fakeTx().tx, T, NOW, ctx)) ?? [];
    const scope = { tenant_id: A, school_id: null };
    const outside = authorityOf([], scope, live, ctx, T, NOW);
    const member = authorityOf(
      [assigned(A, 'pilot', 1, 6)],
      scope,
      live,
      ctx,
      T,
      NOW,
    );
    const ops = (grants: Set<string> | null) =>
      [...(grants ?? [])].map((g) => (JSON.parse(g) as { op: string }).op);
    expect(ops(outside).sort()).toEqual([...TEST_PRE_PRINCIPAL_OPS].sort());
    expect(outside && [...outside].every((g) => member?.has(g))).toBe(true);
    expect(ops(member).sort()).toEqual(
      [...TEST_PRE_PRINCIPAL_OPS, TEST_OPS[0]].sort(),
    );
  });

  it('refuses a stale expected revision; replays the same document; refuses a different document for a taken revision', async () => {
    const { db, tx } = fakeTx({
      revisions: [
        {
          revision: 1,
          document_digest: sha256Digest('other'),
          effect_id: 'e',
          generation: 5n,
          classification: 'NARROWING_OR_EQUAL',
        },
      ],
    });
    expect(
      await commitCohortChange(tx, doc(membership(A)), membership(A), ctx, 'o'),
    ).toEqual({ outcome: 'REFUSED', code: 'REVISION_STALE' });
    const fresh = fakeTx({
      revisions: [
        { revision: 1 },
        { revision: 2, document_digest: sha256Digest('x') },
      ],
    });
    expect(
      await commitCohortChange(
        fresh.tx,
        doc(membership(A), { expected_revision: 2, new_revision: 3 }),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ outcome: 'COMMITTED' });
    const behind = fakeTx({
      revisions: [
        { revision: 1 },
        { revision: 2, document_digest: sha256Digest('x') },
        { revision: 3 },
      ],
    });
    expect(
      await commitCohortChange(
        behind.tx,
        doc(membership(A), { expected_revision: 1, new_revision: 2 }),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'REVISION_STALE' });
    const ahead = fakeTx({ revisions: [{ revision: 1 }] });
    expect(
      await commitCohortChange(
        ahead.tx,
        doc(membership(A), { expected_revision: 3, new_revision: 4 }),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'REVISION_STALE' });
    expect(ahead.db.written).toEqual([]);
    const skip = fakeTx({ revisions: [{ revision: 1 }] });
    expect(
      await commitCohortChange(
        skip.tx,
        doc(membership(A), { expected_revision: 0, new_revision: 1 }),
        membership(A),
        ctx,
        'o',
      ),
    ).toMatchObject({ code: 'REVISION_STALE' });
    const first = fakeTx();
    const committed = await commitCohortChange(
      first.tx,
      doc(membership(A)),
      membership(A),
      ctx,
      'o',
    );
    expect(
      await commitCohortChange(
        first.tx,
        doc(membership(A)),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ ...committed, outcome: 'REPLAYED' });
    expect(first.db.written).toHaveLength(1);
    expect(db.written).toEqual([]);
  });

  it.each([
    ['no revision recorded yet', [], 1],
    ['revision 1 recorded', [{ revision: 1 }], 2],
    ['revision 2 recorded', [{ revision: 1 }, { revision: 2 }], 5],
  ])(
    'REVISION_STALE guard alone: with %s, an expected revision that is not the stored head is refused with no write and no fence step',
    async (_name, revisions, expected) => {
      // The target revision (expected + 1) is unoccupied, so the replay/taken
      // branch cannot catch it: only the expected-revision guard refuses.
      const { db, tx } = fakeTx({ revisions });
      const out = await commitCohortChange(
        tx,
        doc(membership(A), {
          expected_revision: expected,
          new_revision: expected + 1,
        }),
        membership(A),
        ctx,
        'o',
      );
      expect(out).toEqual({ outcome: 'REFUSED', code: 'REVISION_STALE' });
      expect(db.revisions).toHaveLength(revisions.length);
      expect(db.written).toEqual([]);
      expect(db.fence).toMatchObject({ generation: 5n });
    },
  );

  it.each([
    [
      'a membership that does not hash to the signed digest',
      () => [doc(membership(A)), membership(B)],
      'MEMBERSHIP_DIGEST_MISMATCH',
    ],
    [
      'a non-canonical membership',
      () => {
        const m = `[{"tenant_id":"${A}","school_id":null}]`;
        return [doc(m), m];
      },
      'MEMBERSHIP_INVALID',
    ],
    [
      'a duplicate member',
      () => {
        const m = canonicalJson([
          { school_id: null, tenant_id: A },
          { school_id: null, tenant_id: A },
        ]);
        return [doc(m), m];
      },
      'MEMBERSHIP_INVALID',
    ],
    [
      'a member that is not a UUID scope',
      () => {
        const m = canonicalJson([{ school_id: null, tenant_id: 'tenant-1' }]);
        return [doc(m), m];
      },
      'MEMBERSHIP_INVALID',
    ],
    [
      'a skipped revision',
      () => [doc(membership(A), { new_revision: 2 }), membership(A)],
      'REVISION_NOT_NEXT',
    ],
    [
      'another target',
      () => [
        doc(membership(A), { target_key: 'vercel:p:prod' }),
        membership(A),
      ],
      'TARGET_NOT_BOUND',
    ],
    [
      'a caller-chosen classification',
      () => [
        doc(membership(A), { classification: 'NARROWING_OR_EQUAL' }),
        membership(A),
      ],
      'body:UNKNOWN_FIELD:classification',
    ],
  ])('refuses %s', async (_name, make, finding) => {
    const [bytes, members] = make();
    const { db, tx } = fakeTx();
    const r = await commitCohortChange(tx, bytes, members, ctx, 'o');
    expect(r).toMatchObject({ outcome: 'REFUSED', code: 'DOCUMENT_INVALID' });
    expect(r.outcome === 'REFUSED' && r.findings).toContain(finding);
    expect(db.written).toEqual([]);
  });

  it('refuses to move a scope out of another cohort implicitly', async () => {
    const { db, tx } = fakeTx({
      assignments: [assigned(A, 'other-cohort', 1, 4)],
    });
    expect(
      await commitCohortChange(tx, doc(membership(A)), membership(A), ctx, 'o'),
    ).toEqual({ outcome: 'REFUSED', code: 'SCOPE_IN_OTHER_COHORT' });
    expect(db.written).toEqual([]);
  });

  it('unverifiable served bytes or an ambiguous current assignment are INDETERMINATE, never empty authority', async () => {
    const tampered = profiles([TEST_OPS[0]]);
    tampered[0].manifest.policy_digest = sha256Digest('rotated-policy');
    expect(
      await commitCohortChange(
        fakeTx({ live: tampered }).tx,
        doc(membership(A), {}, [root]),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'COHORT_AUTHORITY_INDETERMINATE' });
    const ambiguous = [assigned(B, 'pilot', 1, 4), assigned(B, 'pilot', 2, 4)];
    expect(
      await commitCohortChange(
        fakeTx({ assignments: ambiguous, revisions: [{ revision: 1 }] }).tx,
        doc(membership(A), { expected_revision: 1, new_revision: 2 }, [root]),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'COHORT_AUTHORITY_INDETERMINATE' });
  });

  it('refuses an assignment set over the ceiling, a database clock behind the fence, and rolls back on a fence race', async () => {
    expect(
      await commitCohortChange(
        fakeTx({ assignments: null }).tx,
        doc(membership(A)),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'COHORT_SET_TOO_LARGE' });
    expect(
      await commitCohortChange(
        fakeTx({ now: new Date('2026-05-01Z') }).tx,
        doc(membership(A)),
        membership(A),
        ctx,
        'o',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'CLOCK_ROLLBACK' });
    await expect(
      commitCohortChange(
        fakeTx({ race: true }).tx,
        doc(membership(A)),
        membership(A),
        ctx,
        'o',
      ),
    ).rejects.toThrow('CAS_CONFLICT');
  });

  it('ingress binds the session to the exact document and passes the membership and session principal', async () => {
    const bytes = doc(membership(A));
    const key = cohortChangeIdempotencyKey(T, 'pilot', 1, sha256Digest(bytes));
    const session = (o: Partial<OperatorSession> = {}): OperatorSession => ({
      principal: 'operator-1',
      owner: false,
      platform_operator: true,
      mfa_stepped_up: true,
      channel: 'OPERATOR',
      csrf_verified: false,
      rate_limit_allowed: true,
      idempotency_key: key,
      evidence_digest: sha256Digest(bytes),
      ...o,
    });
    const make = (s: OperatorSession) => {
      const effects = {
        revokeKey: jest.fn(),
        changeCohort: jest.fn(async () => ({
          outcome: 'UNAVAILABLE' as const,
        })),
      };
      const none = jest.fn();
      return {
        effects,
        svc: new ReleaseAuthorityControlService(
          { admitArtifact: none, admitProfile: none },
          { transition: none, lookupIntent: none },
          {
            session: async () => s,
            context: async () => ctx,
            consume: async () => true,
          },
          effects,
        ),
      };
    };
    const ok = make(session());
    expect(await ok.svc.changeCohort('ref', bytes, membership(A))).toEqual({
      outcome: 'UNAVAILABLE',
    });
    expect(ok.effects.changeCohort).toHaveBeenCalledWith(
      bytes,
      membership(A),
      ctx,
      'operator-1',
      expect.any(Function),
    );
    for (const bad of [
      session({ idempotency_key: 'other' }),
      session({ evidence_digest: sha256Digest(membership(A)) }),
    ]) {
      const run = make(bad);
      expect(await run.svc.changeCohort('ref', bytes, membership(A))).toEqual({
        outcome: 'REFUSED',
        code: 'OPERATOR_SESSION_REQUIRED',
      });
      expect(run.effects.changeCohort).not.toHaveBeenCalled();
    }
    const wrongMembers = make(session());
    expect(
      await wrongMembers.svc.changeCohort('ref', bytes, membership(B)),
    ).toEqual({ outcome: 'REFUSED', code: 'OPERATOR_SESSION_REQUIRED' });
  });
});
