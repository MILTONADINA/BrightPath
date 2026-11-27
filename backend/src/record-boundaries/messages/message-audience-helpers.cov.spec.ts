import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RECORD_BOUNDARY_PROFILE_DENIED } from '../../common/capabilities/record-boundaries.capabilities';
import { acceptOrReplay } from './message-audience-accept.helper';
import {
  assertMessageReadAdmitted,
  assertMessageSendAdmitted,
  organizationPredicate,
  resolveMessageSenderScope,
  senderNotAuthorized,
} from './message-audience-access.helper';
import {
  insertSnapshot,
  toOperationView,
  toSnapshotView,
} from './message-audience-snapshot.helper';
import {
  currentClassRecipientIds,
  deriveClassAudience,
  isSenderAssignedToClass,
} from './message-class-audience.helper';

const T = 't';
const O = 'o';
const code = async (p: Promise<unknown> | (() => void)) => {
  try {
    if (typeof p === 'function') p();
    else await p;
  } catch (e) {
    return ((e as DomainException).getResponse() as { code: string }).code;
  }
  return null;
};
const snap = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  tenant_id: T,
  organization_id: O,
  kind: 'class',
  purpose: 'p',
  sender_user_id: 'u',
  target_class_id: 'c',
  target_user_id: null,
  attachment_file_ids: [],
  estimated_count: 2,
  excluded_count: 1,
  committed_count: 1,
  exclusion_counts: { no_account: 1 },
  dispatch_state: 'pending',
  intent_id: 'i',
  intent_digest: 'dg',
  accepted_at: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

describe('acceptOrReplay', () => {
  const intent = {
    tenantId: T,
    organizationId: O,
    intentId: 'i',
    digest: 'dg',
  };
  const mk = () => ({ message_audience_snapshots: { findFirst: jest.fn() } });
  const dispatcher = () => ({ resume: jest.fn().mockResolvedValue(undefined) });

  it('replays with the same digest, scoped to tenant and school, and resumes dispatch', async () => {
    const prisma = mk();
    const d = dispatcher();
    prisma.message_audience_snapshots.findFirst.mockResolvedValue(snap());
    const res = await acceptOrReplay(
      prisma as never,
      d as never,
      intent,
      jest.fn(),
    );
    expect(res.id).toBe('s1');
    expect(d.resume).toHaveBeenCalledTimes(1);
    expect(
      prisma.message_audience_snapshots.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      organization_id: O,
      intent_id: 'i',
    });
  });

  it('rejects a replay with a different digest', async () => {
    const prisma = mk();
    prisma.message_audience_snapshots.findFirst.mockResolvedValue(
      snap({ intent_digest: 'other' }),
    );
    expect(
      await code(
        acceptOrReplay(
          prisma as never,
          dispatcher() as never,
          intent,
          jest.fn(),
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
  });

  it('accepts a first send, resumes and reloads (falling back to the accepted row)', async () => {
    const prisma = mk();
    const d = dispatcher();
    prisma.message_audience_snapshots.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    const accept = jest.fn().mockResolvedValue(snap({ id: 'new' }));
    const res = await acceptOrReplay(
      prisma as never,
      d as never,
      intent,
      accept,
    );
    expect(res.id).toBe('new');
    expect(d.resume).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'new' }),
    );
  });

  it('converges on the winner after a unique race and refuses a foreign intent', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const prisma = mk();
    prisma.message_audience_snapshots.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(snap({ id: 'winner' }))
      .mockResolvedValueOnce(snap({ id: 'winner' }));
    const res = await acceptOrReplay(
      prisma as never,
      dispatcher() as never,
      intent,
      jest.fn().mockRejectedValue(dup),
    );
    expect(res.id).toBe('winner');

    const p2 = mk();
    p2.message_audience_snapshots.findFirst.mockResolvedValue(null);
    expect(
      await code(
        acceptOrReplay(
          p2 as never,
          dispatcher() as never,
          intent,
          jest.fn().mockRejectedValue(dup),
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
    const boom = new Error('boom');
    await expect(
      acceptOrReplay(
        p2 as never,
        dispatcher() as never,
        intent,
        jest.fn().mockRejectedValue(boom),
      ),
    ).rejects.toBe(boom);
  });
});

describe('message audience access', () => {
  it('denies send and read by profile', async () => {
    expect(
      await code(() =>
        assertMessageSendAdmitted(
          'record-boundaries.message.class.send' as never,
          ['admin'],
        ),
      ),
    ).toBe(ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED);
    for (const kind of ['class', 'direct', 'group'] as const) {
      expect(await code(() => assertMessageReadAdmitted(kind))).toBe(
        ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
      );
    }
  });

  it('refuses an admitted profile when the role holds no grant', async () => {
    const op = 'record-boundaries.message.class.send' as never;
    const denied = RECORD_BOUNDARY_PROFILE_DENIED as Set<unknown>;
    denied.delete(op);
    try {
      expect(await code(() => assertMessageSendAdmitted(op, ['teacher']))).toBe(
        ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
      );
      expect(() => assertMessageReadAdmitted('class')).not.toThrow();
    } finally {
      denied.add(op);
    }
  });

  it('resolves no sender scope while no role is granted and fails closed on missing ids', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: O }]),
      },
    };
    const scope = await resolveMessageSenderScope(
      prisma as never,
      T,
      'u',
      'record-boundaries.message.class.send' as never,
    );
    expect(scope).toEqual({ tenantWide: false, organizationIds: [] });
    expect(prisma.user_roles.findMany.mock.calls[0][0].where).toEqual({
      user_id: 'u',
      tenant_id: T,
    });
    await expect(
      resolveMessageSenderScope(
        prisma as never,
        '',
        'u',
        'record-boundaries.message.class.send' as never,
      ),
    ).rejects.toThrow();
  });

  it('builds a never-wildcard organization predicate', () => {
    expect(
      organizationPredicate({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
    expect(
      organizationPredicate({ tenantWide: false, organizationIds: [O] }),
    ).toEqual({ organization_id: { in: [O] } });
    expect(senderNotAuthorized()).toBeInstanceOf(DomainException);
  });
});

describe('message audience snapshot', () => {
  it('inserts snapshot, recipient operations and an audit row in one tx', async () => {
    const tx = {
      message_audience_snapshots: {
        create: jest.fn().mockResolvedValue(snap()),
      },
      message_recipient_operations: { createMany: jest.fn() },
      audit_logs: { create: jest.fn() },
    };
    const res = await insertSnapshot(
      tx as never,
      {
        tenantId: T,
        organizationId: O,
        kind: 'class',
        purpose: 'p',
        senderId: 'u',
        classId: 'c',
        targetUserId: null,
        body: 'b',
        attachmentFileIds: [],
        audienceDigest: 'ad',
        recipientUserIds: ['r1', 'r2'],
        basis: 'basis',
        excludedCount: 1,
        exclusionCounts: {
          no_account: 1,
          no_parent_role_in_school: 0,
          cross_school_learner: 0,
        },
        intentId: 'i',
        intentDigest: 'dg',
      } as never,
    );
    expect(res.id).toBe('s1');
    expect(
      tx.message_audience_snapshots.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: O,
      estimated_count: 3,
      committed_count: 2,
    });
    const ops =
      tx.message_recipient_operations.createMany.mock.calls[0][0].data;
    expect(ops).toHaveLength(2);
    expect(ops[0]).toMatchObject({
      tenant_id: T,
      organization_id: O,
      snapshot_id: 's1',
      recipient_user_id: 'r1',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      school_id: O,
    });
  });

  it('maps views including null fallbacks', () => {
    const v = toSnapshotView(
      snap({ exclusion_counts: null, target_class_id: null }) as never,
    );
    expect(v).toMatchObject({
      class_id: null,
      exclusion_counts: {
        no_account: 0,
        no_parent_role_in_school: 0,
        cross_school_learner: 0,
      },
    });
    const op = toOperationView({
      id: 'o1',
      recipient_user_id: 'r',
      channel: 'in_app',
      authorization_outcome: 'authorized',
      dispatch_state: 'pending',
      withheld_reason: null,
      dispatched_at: null,
      provider_state: 'none',
      read_state: 'unread',
      read_at: null,
    } as never);
    expect(op).toMatchObject({
      withheld_reason: null,
      dispatched_at: null,
      read_at: null,
    });
    const op2 = toOperationView({
      id: 'o2',
      recipient_user_id: 'r',
      channel: 'in_app',
      authorization_outcome: 'a',
      dispatch_state: 'sent',
      withheld_reason: 'x',
      dispatched_at: new Date('2026-01-02T00:00:00Z'),
      provider_state: 'p',
      read_state: 'read',
      read_at: new Date('2026-01-03T00:00:00Z'),
    } as never);
    expect(op2).toMatchObject({
      withheld_reason: 'x',
      dispatched_at: '2026-01-02T00:00:00.000Z',
      read_at: '2026-01-03T00:00:00.000Z',
    });
  });
});

describe('message class audience', () => {
  const scope = { tenantId: T, organizationId: O, classId: 'c' };
  const raw = (...results: unknown[]) => {
    const q = jest.fn();
    results.forEach((r) => q.mockResolvedValueOnce(r));
    return { $queryRaw: q };
  };
  const cand = (over: Record<string, unknown>) => ({
    guardian_id: 'g',
    user_id: 'u',
    same_school: true,
    has_parent_role: true,
    has_profile: true,
    ...over,
  });

  it('detects teacher assignment', async () => {
    expect(
      await isSenderAssignedToClass(
        raw([{ assigned: true }]) as never,
        scope,
        'u',
      ),
    ).toBe(true);
    expect(await isSenderAssignedToClass(raw([]) as never, scope, 'u')).toBe(
      false,
    );
  });

  it('derives a deduplicated, classified audience', async () => {
    const db = raw([
      cand({ guardian_id: 'g1', user_id: 'b' }),
      cand({ guardian_id: 'g2', user_id: 'b' }),
      cand({ guardian_id: 'g3', user_id: 'a' }),
      cand({ guardian_id: 'g4', user_id: null }),
      cand({ guardian_id: 'g5', user_id: 'x', same_school: false }),
      cand({ guardian_id: 'g6', user_id: 'y', has_parent_role: false }),
    ]);
    const plan = await deriveClassAudience(db as never, scope);
    expect(plan.recipientUserIds).toEqual(['a', 'b']);
    expect(plan.exclusionCounts).toEqual({
      no_account: 1,
      no_parent_role_in_school: 1,
      cross_school_learner: 1,
    });
    expect(plan).toMatchObject({ estimatedCount: 5, excludedCount: 3 });
  });

  it('refuses an empty or oversized audience', async () => {
    expect(
      await code(
        deriveClassAudience(raw([cand({ user_id: null })]) as never, scope),
      ),
    ).toBe(ErrorCode.MESSAGE_AUDIENCE_EMPTY);
    const many = Array.from({ length: 1001 }, (_, i) =>
      cand({ guardian_id: `g${i}`, user_id: `u${i}` }),
    );
    expect(await code(deriveClassAudience(raw(many) as never, scope))).toBe(
      ErrorCode.MESSAGE_AUDIENCE_SIZE_EXCEEDED,
    );
  });

  it('revalidates current recipients', async () => {
    const empty = raw();
    expect(
      (await currentClassRecipientIds(empty as never, scope, [])).size,
    ).toBe(0);
    expect(empty.$queryRaw).not.toHaveBeenCalled();
    const db = raw([{ user_id: 'a' }]);
    expect([
      ...(await currentClassRecipientIds(db as never, scope, ['a', 'b'])),
    ]).toEqual(['a']);
  });
});
