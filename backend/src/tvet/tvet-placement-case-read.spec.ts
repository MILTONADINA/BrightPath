import { NotFoundException } from '@nestjs/common';
import {
  listPlacementCases,
  readPlacementCase,
} from './tvet-placement-case-read.helper';

const grants = { granted: jest.fn() };
const args = { tenantId: 't1', actorId: 'a1' };
const scope = { tenantWide: false, organizationIds: ['org1'] };

function prismaFor(over: Record<string, unknown> = {}) {
  return {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'pl1',
        status: 'ongoing',
        placement_version: 1,
        students: { organization_id: 'org1' },
      }),
    },
    placement_cases: { findMany: jest.fn(), findFirst: jest.fn() },
    ...over,
  } as never as Parameters<typeof listPlacementCases>[0] & {
    placement_cases: { findMany: jest.Mock; findFirst: jest.Mock };
    industry_attachments: { findFirst: jest.Mock };
  };
}

beforeEach(() => {
  grants.granted.mockReset();
  grants.granted.mockResolvedValue(['placement.case.read']);
});

describe('listPlacementCases', () => {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `c${i}` }));

  it('pages by keyset, predicated on the placement school, with a next cursor', async () => {
    const prisma = prismaFor();
    prisma.placement_cases.findMany.mockResolvedValue(rows(3));
    const out = await listPlacementCases(
      prisma,
      grants,
      'pl1',
      { limit: 2, cursor: 'c-prev' } as never,
      args,
    );
    expect(prisma.placement_cases.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 't1', organization_id: 'org1', placement_id: 'pl1' },
      take: 3,
      cursor: { id: 'c-prev' },
      skip: 1,
    });
    expect(out).toEqual({ data: rows(2), next_cursor: 'c1' });
  });

  it('defaults to 20, clamps to 100 and ends with a null cursor', async () => {
    const prisma = prismaFor();
    prisma.placement_cases.findMany.mockResolvedValue(rows(1));
    const out = await listPlacementCases(
      prisma,
      grants,
      'pl1',
      {} as never,
      args,
    );
    expect(prisma.placement_cases.findMany.mock.calls[0][0].take).toBe(21);
    expect(prisma.placement_cases.findMany.mock.calls[0][0]).not.toHaveProperty(
      'cursor',
    );
    expect(out.next_cursor).toBeNull();
    await listPlacementCases(
      prisma,
      grants,
      'pl1',
      { limit: 9999 } as never,
      args,
    );
    expect(prisma.placement_cases.findMany.mock.calls[1][0].take).toBe(101);
  });

  it('denies the read when the capability is not granted for the school', async () => {
    const prisma = prismaFor();
    grants.granted.mockResolvedValue([]);
    await expect(
      listPlacementCases(prisma, grants, 'pl1', {} as never, args),
    ).rejects.toBeDefined();
    expect(prisma.placement_cases.findMany).not.toHaveBeenCalled();
  });

  it('is not-found when the placement is outside the actor school scope', async () => {
    const prisma = prismaFor();
    prisma.industry_attachments.findFirst.mockResolvedValue(null);
    await expect(
      listPlacementCases(prisma, grants, 'pl1', {} as never, {
        ...args,
        organizationScope: scope,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.industry_attachments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: 'pl1', tenant_id: 't1' });
    expect(
      prisma.industry_attachments.findFirst.mock.calls[0][0].where,
    ).toHaveProperty('students');
  });
});

describe('readPlacementCase', () => {
  const found = { placement_id: 'pl1', organization_id: 'org1' };

  it('reads the case with its bounded ordered routes, school-predicated', async () => {
    const prisma = prismaFor();
    prisma.placement_cases.findFirst
      .mockResolvedValueOnce(found)
      .mockResolvedValueOnce({ id: 'c1', routes: [] });
    await expect(
      readPlacementCase(prisma, grants, 'c1', args),
    ).resolves.toEqual({
      id: 'c1',
      routes: [],
    });
    expect(prisma.placement_cases.findFirst.mock.calls[0][0].where).toEqual({
      id: 'c1',
      tenant_id: 't1',
    });
    expect(prisma.placement_cases.findFirst.mock.calls[1][0]).toMatchObject({
      where: { id: 'c1', tenant_id: 't1', organization_id: 'org1' },
      include: { routes: { orderBy: { created_at: 'asc' }, take: 100 } },
    });
  });

  it('is not-found for an unknown case', async () => {
    const prisma = prismaFor();
    prisma.placement_cases.findFirst.mockResolvedValue(null);
    await expect(
      readPlacementCase(prisma, grants, 'c1', args),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.industry_attachments.findFirst).not.toHaveBeenCalled();
  });

  it('is not-found when the case school differs from the placement school', async () => {
    const prisma = prismaFor();
    prisma.placement_cases.findFirst.mockResolvedValue({
      placement_id: 'pl1',
      organization_id: 'orgOther',
    });
    await expect(
      readPlacementCase(prisma, grants, 'c1', args),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.placement_cases.findFirst).toHaveBeenCalledTimes(1);
  });

  it('is not-found when the scoped re-read finds nothing', async () => {
    const prisma = prismaFor();
    prisma.placement_cases.findFirst
      .mockResolvedValueOnce(found)
      .mockResolvedValueOnce(null);
    await expect(
      readPlacementCase(prisma, grants, 'c1', args),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
