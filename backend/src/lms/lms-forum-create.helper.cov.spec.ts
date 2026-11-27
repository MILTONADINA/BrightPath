import { NotFoundException } from '@nestjs/common';
import { createDraftForum } from './lms-forum-create.helper';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';

const S = '22222222-2222-4222-8222-222222222222';
const CLASS = '44444444-4444-4444-8444-444444444444';
const actor = {
  actorId: 'u1',
  tenantId: 't1',
  roleScope: { tenantWide: false, organizationIds: [S] },
  roleRows: [{ role: 'teacher', organization_id: S }],
} as never;
const dto = {
  title: 'Algebra',
  class_id: CLASS,
  intent_id: 'intent-1',
} as never;
const digest = forumEffectDigest({
  title: 'Algebra',
  description: undefined,
  course_offering_id: undefined,
  class_id: CLASS,
});
const row = (d: string) => ({
  id: 'f1',
  tenant_id: 't1',
  organization_id: S,
  course_offering_id: null,
  class_id: CLASS,
  title: 'Algebra',
  description: null,
  lifecycle_state: 'draft',
  lifecycle_version: 1,
  created_by: 'u1',
  created_at: new Date('2026-01-01T00:00:00Z'),
  create_effect_digest: d,
});

function setup() {
  const tx = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  const prisma = {
    classes: { findFirst: jest.fn().mockResolvedValue({ organization_id: S }) },
    $queryRaw: jest.fn(),
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, p: prisma as never, tx };
}

describe('createDraftForum', () => {
  it('refuses a structurally invalid anchor before any read', async () => {
    const { prisma, p } = setup();
    await expect(
      createDraftForum(p, actor, { title: 'x', intent_id: 'i' } as never),
    ).rejects.toMatchObject({
      message: expect.stringContaining('exactly one anchor'),
    });
    await expect(
      createDraftForum(p, actor, {
        title: 'x',
        intent_id: 'i',
        class_id: CLASS,
        course_offering_id: 'co',
      } as never),
    ).rejects.toBeDefined();
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });

  it('404s when the class is unknown in the tenant', async () => {
    const { prisma, p } = setup();
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(createDraftForum(p, actor, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: { id: CLASS, tenant_id: 't1' },
      select: { organization_id: true },
    });
  });

  it('404s when the actor holds no role in the class school', async () => {
    const { p } = setup();
    const other = {
      ...(actor as object),
      roleScope: { tenantWide: false, organizationIds: ['x'] },
    } as never;
    await expect(createDraftForum(p, other, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('replays an identical existing intent and refuses a different one', async () => {
    const { prisma, p } = setup();
    prisma.$queryRaw.mockResolvedValueOnce([row(digest)]);
    await expect(createDraftForum(p, actor, dto)).resolves.toMatchObject({
      id: 'f1',
      lifecycle_state: 'draft',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.$queryRaw.mockResolvedValueOnce([row('other')]);
    await expect(createDraftForum(p, actor, dto)).rejects.toMatchObject({
      message: expect.stringContaining('different forum request'),
    });
  });

  it('inserts the draft and its create transition', async () => {
    const { prisma, p, tx } = setup();
    prisma.$queryRaw.mockResolvedValueOnce([]);
    tx.$queryRaw.mockResolvedValue([row(digest)]);
    await expect(createDraftForum(p, actor, dto)).resolves.toMatchObject({
      id: 'f1',
      organization_id: S,
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('resolves a conflict race to the winner, 404s if it vanished, refuses a differing winner', async () => {
    const { prisma, p, tx } = setup();
    tx.$queryRaw.mockResolvedValue([]);
    prisma.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(digest)]);
    await expect(createDraftForum(p, actor, dto)).resolves.toMatchObject({
      id: 'f1',
    });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(createDraftForum(p, actor, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    prisma.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row('other')]);
    await expect(createDraftForum(p, actor, dto)).rejects.toMatchObject({
      message: expect.stringContaining('different forum request'),
    });
  });
});
