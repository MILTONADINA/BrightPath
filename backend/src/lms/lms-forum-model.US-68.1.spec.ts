import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_FORUM_CAPABILITY,
  LMS_FORUM_CAPABILITY_GRANTS,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { listLmsForums } from './lms-forum-list.helper';
import { applyForumTransition } from './lms-forum-transition.helper';

const T = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
const FORUM = '55555555-5555-4555-8555-555555555555';
const AUTHOR = '66666666-6666-4666-8666-666666666666';
const PEER = '77777777-7777-4777-8777-777777777777';

const peer: LmsForumActor = {
  actorId: PEER,
  tenantId: T,
  roleScope: { tenantWide: false, organizationIds: [S] },
  roleRows: [{ role: 'teacher', organization_id: S }],
};

const MANAGE_ONLY: LmsForumCapabilityGrants = {
  ...LMS_FORUM_CAPABILITY_GRANTS,
  [LMS_FORUM_CAPABILITY.MANAGE]: ['teacher'],
};

function row(over: Record<string, unknown> = {}) {
  return {
    id: FORUM,
    tenant_id: T,
    organization_id: S,
    course_offering_id: null,
    class_id: 'c1',
    title: 'Draft forum',
    description: 'secret draft text',
    lifecycle_state: 'draft',
    lifecycle_version: 1,
    created_by: AUTHOR,
    created_at: new Date('2026-11-10T00:00:00Z'),
    ...over,
  };
}

function prismaMock() {
  const tx = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  return {
    tx,
    $queryRaw: jest.fn(),
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
}

describe('US-68.1 a created forum is an undiscoverable draft until published', () => {
  it('the participant listing is scoped to tenant, school and active state', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([]);
    const out = await listLmsForums(
      prisma as any,
      LMS_FORUM_CAPABILITY_GRANTS,
      peer,
      {
        limit: 500,
      },
    );
    expect(out).toEqual({ items: [], next_cursor: null });
    const [sql, ...values] = prisma.$queryRaw.mock.calls[0];
    const text =
      (sql as { strings?: string[] }).strings?.join('?') ?? String(sql);
    expect(text).toContain("lifecycle_state = 'active'");
    expect(values).toEqual(expect.arrayContaining([T, PEER, 101]));
  });

  it('a draft is a 404 to a peer without draft-read, never a 403 leak', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValueOnce([row()]);
    await expect(
      applyForumTransition(
        prisma as any,
        LMS_FORUM_CAPABILITY_GRANTS,
        peer,
        'publish',
        FORUM,
        {
          base_version: 1,
          reason: 'go live',
          intent_id: 'intent-1001',
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('the author is denied activation without the publish capability', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValueOnce([
      row({ lifecycle_state: 'reviewed' }),
    ]);
    const author = { ...peer, actorId: AUTHOR };
    const err = await applyForumTransition(
      prisma as any,
      LMS_FORUM_CAPABILITY_GRANTS,
      author,
      'publish',
      FORUM,
      { base_version: 1, reason: 'go live', intent_id: 'intent-1002' },
    ).catch((e) => e);
    expect((err as DomainException).code).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(
      JSON.stringify((err as DomainException).getResponse()),
    ).not.toContain('secret draft text');
  });

  it('a replayed suspend returns the existing outcome with no new write', async () => {
    const prisma = prismaMock();
    const dto = { base_version: 2, reason: 'pause', intent_id: 'intent-1003' };
    const digest = forumEffectDigest({
      operation: 'suspend',
      forum_id: FORUM,
      base_version: 2,
      reason: 'pause',
    });
    prisma.$queryRaw
      .mockResolvedValueOnce([
        row({ lifecycle_state: 'suspended', lifecycle_version: 3 }),
      ])
      .mockResolvedValueOnce([{ effect_digest: digest }]);
    const out = await applyForumTransition(
      prisma as any,
      MANAGE_ONLY,
      peer,
      'suspend',
      FORUM,
      dto,
    );
    expect(out.lifecycle_state).toBe('suspended');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reusing an intent for a different request is refused', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        row({ lifecycle_state: 'active', lifecycle_version: 2 }),
      ])
      .mockResolvedValueOnce([{ effect_digest: 'f'.repeat(64) }]);
    const err = await applyForumTransition(
      prisma as any,
      MANAGE_ONLY,
      peer,
      'close',
      FORUM,
      {
        base_version: 2,
        reason: 'other',
        intent_id: 'intent-1004',
      },
    ).catch((e) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
  });

  it('an invalid transition from closed is refused without a write', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        row({ lifecycle_state: 'closed', lifecycle_version: 4 }),
      ])
      .mockResolvedValueOnce([]);
    const err = await applyForumTransition(
      prisma as any,
      MANAGE_ONLY,
      peer,
      'suspend',
      FORUM,
      {
        base_version: 4,
        reason: 'again',
        intent_id: 'intent-1005',
      },
    ).catch((e) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.FORUM_TRANSITION_INVALID,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
