import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { LearnerRelationshipsService } from './learner-relationships.service';
import { relationshipRequestDigest } from './learner-relationship-write.helper';

/**
 * US-21.8 / FR-011 / FR-003 / FR-004 / FR-001: relationship transitions are
 * idempotent versioned writes whose relationship, version, audit and outbox
 * rows commit in one transaction, inside tenant and school scope.
 */
const T = 't-1';
const ORG = '11111111-1111-4111-8111-111111111111';
const LEARNER = '22222222-2222-4222-8222-222222222222';
const GUARDIAN = '33333333-3333-4333-8333-333333333333';
const REL = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const ACTOR = '66666666-6666-4666-8666-666666666666';

function row(over: Record<string, unknown> = {}) {
  return {
    id: REL,
    organization_id: ORG,
    learner_id: LEARNER,
    party_type: 'guardian',
    party_id: GUARDIAN,
    purpose: 'guardian',
    state: 'active',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    version: 1,
    created_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  };
}

type Args = { where?: any; data?: any; select?: any };

function harness(
  opts: { prior?: unknown; current?: unknown; updated?: number } = {},
) {
  const calls: string[] = [];
  const tx = {
    learner_relationship_versions: {
      findFirst: jest.fn().mockResolvedValue(opts.prior ?? null),
      create: jest.fn(async (_a: Args) => calls.push('version')),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, organization_id: ORG }),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue({ id: GUARDIAN }) },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: GUARDIAN }) },
    learner_relationships: {
      create: jest.fn(async (_a: Args) => {
        calls.push('relationship');
        return { id: REL };
      }),
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.current === undefined ? row() : opts.current),
      updateMany: jest.fn(async (_a: Args) => {
        calls.push('update');
        return { count: opts.updated ?? 1 };
      }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn(async (_a: Args) => calls.push('audit')) },
    learner_relationship_outbox: {
      create: jest.fn(async (_a: Args) => calls.push('outbox')),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const service = new LearnerRelationshipsService(prisma as never);
  return { service, tx, prisma, calls };
}

const ctx = {
  tenantId: T,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

const establishBody = {
  intent_id: INTENT,
  learner_id: LEARNER,
  party_type: 'guardian' as const,
  party_id: GUARDIAN,
  purpose: 'guardian' as const,
  effective_from: '2026-01-01T00:00:00Z',
  proof_ref: 'proof:doc-1',
};

describe('US-21.8 / FR-011 learner relationship writes', () => {
  it('establish commits relationship, version, audit and outbox in one transaction', async () => {
    const h = harness();
    await h.service.establish(ctx, establishBody);
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(h.calls).toEqual(['relationship', 'version', 'audit', 'outbox']);
    const audit = h.tx.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      tenant_id: T,
      action: 'relationship.created',
      school_id: ORG,
    });
    expect(JSON.stringify(audit.changes)).not.toMatch(/proof|@/);
  });

  it('FR-001: the learner lookup carries tenant, soft-delete and school predicates', async () => {
    const h = harness();
    await h.service.establish(ctx, establishBody);
    expect(h.tx.students.findFirst.mock.calls[0][0].where).toEqual({
      id: LEARNER,
      tenant_id: T,
      deleted_at: null,
      organization_id: { in: [ORG] },
    });
    expect(h.tx.guardians.findFirst.mock.calls[0][0].where).toEqual({
      id: GUARDIAN,
      tenant_id: T,
    });
  });

  it('FR-001: a sibling-school or foreign learner is a uniform not-found with no write', async () => {
    const h = harness();
    h.tx.students.findFirst.mockResolvedValue(null);
    await expect(h.service.establish(ctx, establishBody)).rejects.toMatchObject(
      {
        code: ErrorCode.RELATIONSHIP_NOT_FOUND,
      },
    );
    // Nothing of the relationship is written; only the redacted denial fact.
    expect(h.calls).toEqual(['audit']);
    expect(h.tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      action: 'identity.access.denied',
      status: 'denied',
      user_id: null,
      school_id: null,
      resource_id: null,
    });
    expect(h.tx.learner_relationships.create).not.toHaveBeenCalled();
  });

  it('FR-003: a replayed intent with the same digest returns the first effect', async () => {
    const { intent_id, ...content } = establishBody;
    void intent_id;
    const digest = relationshipRequestDigest(
      'relationship.establish',
      ACTOR,
      content,
    );
    const h = harness({
      prior: { relationship_id: REL, request_digest: digest },
    });
    await h.service.establish(ctx, establishBody);
    expect(h.calls).toEqual([]);
  });

  it('FR-003: the same intent with different content is a conflict', async () => {
    const h = harness({
      prior: { relationship_id: REL, request_digest: 'other' },
    });
    await expect(h.service.establish(ctx, establishBody)).rejects.toMatchObject(
      {
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      },
    );
    expect(h.calls).toEqual([]);
  });

  it('a second open record for the same learner, party and purpose is a conflict', async () => {
    const h = harness();
    h.tx.learner_relationships.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(h.service.establish(ctx, establishBody)).rejects.toMatchObject(
      {
        code: ErrorCode.RELATIONSHIP_CONFLICT,
      },
    );
  });

  it('refuses an interval that ends before it starts', async () => {
    const h = harness();
    await expect(
      h.service.establish(ctx, {
        ...establishBody,
        effective_to: '2025-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_INVALID });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('dispute appends version 2 with compare-and-set on the read version', async () => {
    const h = harness();
    await h.service.transition(ctx, REL, {
      intent_id: INTENT,
      transition: 'dispute',
      expected_version: 1,
    });
    expect(
      h.tx.learner_relationships.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { id: REL, tenant_id: T, organization_id: ORG, version: 1 },
      data: { state: 'disputed', version: 2 },
    });
    expect(h.calls).toEqual(['update', 'version', 'audit', 'outbox']);
    expect(h.tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'relationship.disputed',
    );
  });

  it('a stale expected version is refused with no write', async () => {
    const h = harness();
    await expect(
      h.service.transition(ctx, REL, {
        intent_id: INTENT,
        transition: 'dispute',
        expected_version: 3,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_CONFLICT });
    expect(h.calls).toEqual([]);
  });

  it('a lost compare-and-set race leaves one outcome and no audit', async () => {
    const h = harness({ updated: 0 });
    await expect(
      h.service.transition(ctx, REL, {
        intent_id: INTENT,
        transition: 'revoke',
        expected_version: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_CONFLICT });
    expect(h.calls).toEqual(['update']);
  });

  it('a revoked relationship accepts no further transition', async () => {
    const h = harness({ current: row({ state: 'revoked', version: 2 }) });
    await expect(
      h.service.transition(ctx, REL, {
        intent_id: INTENT,
        transition: 'narrow',
        expected_version: 2,
        effective_to: '2026-06-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_INVALID });
  });

  it('narrow only shortens the interval', async () => {
    const h = harness({
      current: row({ effective_to: new Date('2026-06-01T00:00:00Z') }),
    });
    await expect(
      h.service.transition(ctx, REL, {
        intent_id: INTENT,
        transition: 'narrow',
        expected_version: 1,
        effective_to: '2026-09-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_INVALID });
    await h.service.transition(ctx, REL, {
      intent_id: INTENT,
      transition: 'narrow',
      expected_version: 1,
      effective_to: '2026-03-01T00:00:00Z',
    });
    expect(
      h.tx.learner_relationships.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      state: 'narrowed',
      effective_to: new Date('2026-03-01T00:00:00Z'),
    });
  });

  it('revoke keeps history: it updates state, never deletes', async () => {
    const h = harness();
    await h.service.transition(ctx, REL, {
      intent_id: INTENT,
      transition: 'revoke',
      expected_version: 1,
    });
    expect(
      h.tx.learner_relationships.updateMany.mock.calls[0][0].data.state,
    ).toBe('revoked');
    expect(
      (h.tx.learner_relationships as Record<string, unknown>).delete,
    ).toBeUndefined();
  });

  it('an audit failure rolls the whole change back (no partial grant)', async () => {
    const h = harness();
    h.tx.audit_logs.create.mockRejectedValue(new Error('audit down'));
    await expect(h.service.establish(ctx, establishBody)).rejects.toThrow(
      'audit down',
    );
    expect(h.tx.learner_relationship_outbox.create).not.toHaveBeenCalled();
  });

  it('lists with tenant, school and learner predicates, bounded at 100', async () => {
    const h = harness();
    const findMany = jest.fn().mockResolvedValue([row()]);
    (h.prisma.learner_relationships as Record<string, unknown>).findMany =
      findMany;
    const page = await h.service.list(ctx, LEARNER, { limit: 500 });
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: T, organization_id: ORG, learner_id: LEARNER },
      take: 101,
    });
    expect(page).toMatchObject({ complete: true, next_cursor: null });
  });
});
