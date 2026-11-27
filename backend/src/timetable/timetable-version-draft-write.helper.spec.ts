import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { toDraftView } from './timetable-version-draft.helper';
import {
  createDraftRow,
  draftByIntent,
} from './timetable-version-draft-write.helper';

jest.mock('./timetable-version-draft.helper', () => ({
  DRAFT_SELECT: { id: true },
  slotCreateData: jest.fn(),
  toDraftView: jest.fn(),
}));

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const dto = { intent_id: 'i1', name: 'Draft A', period_id: 'p1' } as never;
const input = {
  actorId: 'a1',
  tenantId: 't1',
  org: 'o1',
  policyId: 'pol1',
  timezone: 'Africa/Nairobi',
  baseVersion: 3,
  dto,
};

describe('timetable-version-draft-write.helper', () => {
  const versions = { findFirst: jest.fn(), create: jest.fn() };
  const prisma = { timetable_versions: versions } as never;
  beforeEach(() => {
    jest.resetAllMocks();
    (toDraftView as jest.Mock).mockImplementation((row: object) => ({
      view: row,
    }));
  });

  it('replays a draft bound to the same intent', async () => {
    versions.findFirst.mockResolvedValue({
      id: 'v1',
      name: 'Draft A',
      period_id: 'p1',
    });
    await expect(draftByIntent(prisma, 't1', 'o1', dto)).resolves.toEqual({
      view: { id: 'v1', name: 'Draft A', period_id: 'p1' },
    });
    expect(versions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', organization_id: 'o1', draft_intent_id: 'i1' },
      select: { id: true },
    });
  });

  it('returns null without a prior draft and refuses an intent bound to different content', async () => {
    versions.findFirst.mockResolvedValue(null);
    await expect(draftByIntent(prisma, 't1', 'o1', dto)).resolves.toBeNull();
    versions.findFirst.mockResolvedValue({
      id: 'v1',
      name: 'Other',
      period_id: 'p1',
    });
    await expect(draftByIntent(prisma, 't1', 'o1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    versions.findFirst.mockResolvedValue({
      id: 'v1',
      name: 'Draft A',
      period_id: 'p9',
    });
    await expect(draftByIntent(prisma, 't1', 'o1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('creates a tenant and school scoped draft', async () => {
    versions.create.mockResolvedValue({ id: 'v2' });
    await expect(createDraftRow(prisma, input)).resolves.toEqual({
      view: { id: 'v2' },
    });
    expect(versions.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      state: 'draft',
      policy_version_id: 'pol1',
      base_version: 3,
      draft_intent_id: 'i1',
      created_by: 'a1',
    });
  });

  it('returns the concurrent winner after a unique violation', async () => {
    versions.create.mockRejectedValue(unique());
    versions.findFirst.mockResolvedValue({
      id: 'w',
      name: 'Draft A',
      period_id: 'p1',
    });
    await expect(createDraftRow(prisma, input)).resolves.toEqual({
      view: { id: 'w', name: 'Draft A', period_id: 'p1' },
    });
  });

  it('rethrows a unique violation when no winner exists, and other errors unchanged', async () => {
    const dup = unique();
    versions.create.mockRejectedValue(dup);
    versions.findFirst.mockResolvedValue(null);
    await expect(createDraftRow(prisma, input)).rejects.toBe(dup);
    const boom = new Error('db');
    versions.create.mockRejectedValue(boom);
    await expect(createDraftRow(prisma, input)).rejects.toBe(boom);
  });
});
