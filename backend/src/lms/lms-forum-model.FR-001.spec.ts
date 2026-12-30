import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_FORUM_CAPABILITY,
  LMS_FORUM_CAPABILITY_GRANTS,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { createDraftForum } from './lms-forum-create.helper';
import { nextForumState } from './lms-forum-lifecycle.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { applyForumTransition } from './lms-forum-transition.helper';

const T = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
const OTHER_S = '33333333-3333-4333-8333-333333333333';
const CLASS = '44444444-4444-4444-8444-444444444444';
const FORUM = '55555555-5555-4555-8555-555555555555';
const ME = '66666666-6666-4666-8666-666666666666';

const actor: LmsForumActor = {
  actorId: ME,
  tenantId: T,
  roleScope: { tenantWide: false, organizationIds: [S] },
  roleRows: [{ role: 'teacher', organization_id: S }],
};

const ALL_GRANTS: LmsForumCapabilityGrants = {
  ...LMS_FORUM_CAPABILITY_GRANTS,
  [LMS_FORUM_CAPABILITY.REVIEW]: ['teacher'],
  [LMS_FORUM_CAPABILITY.PUBLISH]: ['teacher'],
  [LMS_FORUM_CAPABILITY.MANAGE]: ['teacher'],
  [LMS_FORUM_CAPABILITY.READ_DRAFTS]: ['teacher'],
};

function forumRow(over: Record<string, unknown> = {}) {
  return {
    id: FORUM,
    tenant_id: T,
    organization_id: S,
    course_offering_id: null,
    class_id: CLASS,
    title: 'Algebra',
    description: null,
    lifecycle_state: 'draft',
    lifecycle_version: 1,
    created_by: ME,
    created_at: new Date('2026-11-10T00:00:00Z'),
    create_effect_digest: null,
    ...over,
  };
}

function prismaMock() {
  const tx = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  return {
    tx,
    classes: { findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
}

const codeOf = (e: unknown) => (e as DomainException).code;

describe('FR-001 forum on exactly one anchor with a non-active lifecycle', () => {
  it('refuses no anchor and both anchors before any read', async () => {
    const prisma = prismaMock();
    for (const anchors of [
      {},
      { class_id: CLASS, course_offering_id: CLASS },
    ]) {
      const err = await createDraftForum(prisma as any, actor, {
        title: 'x',
        intent_id: 'intent-0001',
        ...anchors,
      }).catch((e) => e);
      expect(codeOf(err)).toBe(ErrorCode.FORUM_ANCHOR_INVALID);
    }
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });

  it('keeps offering anchors disabled because offerings carry no school', async () => {
    const prisma = prismaMock();
    const err = await createDraftForum(prisma as any, actor, {
      title: 'x',
      course_offering_id: CLASS,
      intent_id: 'intent-0002',
    }).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.FORUM_ANCHOR_INVALID);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('answers a uniform 404 for a cross-school or foreign class anchor', async () => {
    const prisma = prismaMock();
    prisma.classes.findFirst.mockResolvedValueOnce({
      organization_id: OTHER_S,
    });
    await expect(
      createDraftForum(prisma as any, actor, {
        title: 'x',
        class_id: CLASS,
        intent_id: 'intent-0003',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.classes.findFirst.mockResolvedValueOnce(null);
    await expect(
      createDraftForum(prisma as any, actor, {
        title: 'x',
        class_id: CLASS,
        intent_id: 'intent-0004',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.classes.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: CLASS, tenant_id: T } }),
    );
  });

  it('creation always yields a draft with a create transition row', async () => {
    const prisma = prismaMock();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: S });
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.tx.$queryRaw.mockResolvedValue([forumRow()]);
    const out = await createDraftForum(prisma as any, actor, {
      title: 'Algebra',
      class_id: CLASS,
      intent_id: 'intent-0005',
    });
    expect(out.lifecycle_state).toBe('draft');
    expect(prisma.tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('only review then publish activate; closed cannot be suspended', () => {
    expect(nextForumState('publish', 'draft')).toBeNull();
    expect(nextForumState('review', 'draft')).toBe('reviewed');
    expect(nextForumState('publish', 'reviewed')).toBe('active');
    expect(nextForumState('suspend', 'closed')).toBeNull();
    expect(nextForumState('correct', 'closed')).toBe('closed');
  });

  it('denies every transition by default: grants are empty (OWNER-GRANT-001)', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({ lifecycle_state: 'reviewed' }),
    ]);
    const err = await applyForumTransition(
      prisma as any,
      LMS_FORUM_CAPABILITY_GRANTS,
      actor,
      'publish',
      FORUM,
      { base_version: 1, reason: 'go', intent_id: 'intent-0006' },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a transition stores actor, authority, base version and reason', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'active', lifecycle_version: 3 }),
      ])
      .mockResolvedValueOnce([]);
    prisma.tx.$queryRaw.mockResolvedValue([
      forumRow({ lifecycle_state: 'suspended', lifecycle_version: 4 }),
    ]);
    const out = await applyForumTransition(
      prisma as any,
      ALL_GRANTS,
      actor,
      'suspend',
      FORUM,
      { base_version: 3, reason: 'conduct review', intent_id: 'intent-0007' },
    );
    expect(out.lifecycle_state).toBe('suspended');
    const values = prisma.tx.$executeRaw.mock.calls[0].slice(1);
    expect(values).toEqual(
      expect.arrayContaining([ME, 'conduct review', 3, 'lms.forum.manage']),
    );
  });

  it('a stale base version is a typed conflict with no write', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'active', lifecycle_version: 5 }),
      ])
      .mockResolvedValueOnce([]);
    const err = await applyForumTransition(
      prisma as any,
      ALL_GRANTS,
      actor,
      'close',
      FORUM,
      {
        base_version: 4,
        reason: 'end of term',
        intent_id: 'intent-0008',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.FORUM_VERSION_CONFLICT);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
