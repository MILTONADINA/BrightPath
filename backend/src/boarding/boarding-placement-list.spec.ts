import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  actorDormitoryGrants,
  listBoardingPlacements,
  placementListStatus,
} from './boarding-placement-list.helper';

/**
 * Behaviour row US-06.2 / FR-002 (BP-BOARDING-PLACE-AC-001): GET
 * /boarding/placements lists placement history, ended rows included, for the
 * dormitories the actor holds a placement or occupancy grant for, with
 * minimized fields and no presence derived from the placement.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '29999999-2222-4222-8222-222222222222';
const DORM = '33333333-3333-4333-8333-333333333333';
const OTHER_DORM = '39999999-3333-4333-8333-333333333333';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

function allocation(id: string, status: string, created: string) {
  return {
    id,
    student_id: '44444444-4444-4444-8444-444444444444',
    dormitory_id: DORM,
    dormitory_room_id: '66666666-6666-4666-8666-666666666666',
    bed_number: 'B-2',
    academic_year_id: '77777777-7777-4777-8777-777777777777',
    status,
    allocation_date: new Date('2026-01-15T00:00:00Z'),
    deallocation_date:
      status === 'vacated' ? new Date('2026-03-01T00:00:00Z') : null,
    placement_policy_version: 2,
    allocated_by: ACTOR,
    created_at: new Date(created),
    // Never selected by the list (minimization):
    notes: 'private note',
    safeguarding_review_note: 'review note',
    placement_reason: 'reason',
  };
}

function makePrisma(grants: Array<Record<string, unknown>>) {
  const rows = [
    allocation(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'occupied',
      '2026-03-02T00:00:00Z',
    ),
    allocation(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'vacated',
      '2026-01-15T00:00:00Z',
    ),
  ];
  const bedFindMany = jest.fn(
    async (args: { select: Record<string, boolean>; take: number }) =>
      rows
        .slice(0, args.take)
        .map((row) =>
          Object.fromEntries(
            Object.keys(args.select).map((k) => [
              k,
              (row as Record<string, unknown>)[k],
            ]),
          ),
        ),
  );
  const prisma = {
    boarding_placement_assignments: {
      findMany: jest.fn(async () => grants),
    },
    boarding_welfare_assignments: { findMany: jest.fn(async () => []) },
    dormitories: {
      findMany: jest.fn(async () => [
        { id: DORM, organization_id: SCHOOL },
        { id: OTHER_DORM, organization_id: SCHOOL },
      ]),
    },
    bed_allocations: {
      findMany: bedFindMany,
      count: jest.fn(async () => rows.length),
    },
  };
  return { prisma: prisma as unknown as PrismaService, bedFindMany };
}

const placeGrant = {
  dormitory_id: DORM,
  organization_id: SCHOOL,
  capability: 'BOARDING_PLACE',
};

describe('actorDormitoryGrants scope and unknown capability', () => {
  it('returns no grants when the actor has no school in scope', async () => {
    const findMany = jest.fn();
    const db = {
      boarding_placement_assignments: { findMany },
      boarding_welfare_assignments: { findMany },
      dormitories: { findMany },
    };
    const grants = await actorDormitoryGrants(db as never, TENANT, 'actor-1', {
      tenantWide: false,
      organizationIds: [],
    });
    expect(grants).toEqual({
      place: new Map(),
      occupancy: new Map(),
      welfareRead: new Map(),
    });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('ignores a grant whose capability or dormitory school does not match', async () => {
    const db = {
      boarding_placement_assignments: {
        findMany: async () => [
          {
            dormitory_id: DORM,
            organization_id: SCHOOL,
            capability: 'OTHER',
          },
        ],
      },
      boarding_welfare_assignments: { findMany: async () => [] },
      dormitories: {
        findMany: async () => [{ id: DORM, organization_id: OTHER_SCHOOL }],
      },
    };
    const grants = await actorDormitoryGrants(db as never, TENANT, 'actor-1', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(grants.place.size).toBe(0);
    expect(grants.occupancy.size).toBe(0);
  });
});

describe('BPA-BOARDING US-06.2 FR-002 placement list', () => {
  it('BP-BOARDING-PLACE-AC-001: lists placement history including ended rows, minimized, presence NOT_RECORDED', async () => {
    const { prisma, bedFindMany } = makePrisma([placeGrant]);
    const page = await listBoardingPlacements(prisma, TENANT, ACTOR, {}, SCOPE);
    expect(page.data.map((p) => p.status)).toEqual(['ACTIVE', 'ENDED']);
    expect(page.data[1].end_date).toBe('2026-03-01');
    for (const item of page.data) {
      expect(item.physical_state).toBe('NOT_RECORDED');
      expect(item).not.toHaveProperty('notes');
      expect(item).not.toHaveProperty('safeguarding_review_note');
      expect(item).not.toHaveProperty('placement_reason');
    }
    const args = bedFindMany.mock.calls[0][0] as unknown as {
      where: Record<string, unknown>;
      select: Record<string, boolean>;
      take: number;
    };
    // Explicit tenant and leaf-school predicates (Prisma bypasses RLS).
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      dormitory_id: { in: [DORM] },
      dormitories: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
      students: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
    });
    expect(args.select).not.toHaveProperty('notes');
    expect(args.select).not.toHaveProperty('safeguarding_review_note');
    expect(args.take).toBe(26); // default 25 plus the look-ahead row
    expect(page.meta).toMatchObject({ total: 2, limit: 25, hasMore: false });
  });

  it('BP-BOARDING-PLACE-AC-001: a generic school role with no dormitory grant lists nothing', async () => {
    const { prisma, bedFindMany } = makePrisma([]);
    const page = await listBoardingPlacements(prisma, TENANT, ACTOR, {}, SCOPE);
    expect(page.data).toEqual([]);
    expect(bedFindMany).not.toHaveBeenCalled();
  });

  it('BP-BOARDING-PLACE-AC-001: a dormitory outside the caller assignments is 404', async () => {
    const { prisma } = makePrisma([placeGrant]);
    await expect(
      listBoardingPlacements(
        prisma,
        TENANT,
        ACTOR,
        { dormitory_id: OTHER_DORM },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-BOARDING-PLACE-AC-001: limit above 100 and a malformed cursor are 400', async () => {
    const { prisma } = makePrisma([placeGrant]);
    await expect(
      listBoardingPlacements(prisma, TENANT, ACTOR, { limit: 101 }, SCOPE),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      listBoardingPlacements(prisma, TENANT, ACTOR, { after: '%%%' }, SCOPE),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BP-BOARDING-PLACE-AC-001: a grant whose dormitory belongs to another school counts for nothing', async () => {
    const { prisma } = makePrisma([
      {
        dormitory_id: DORM,
        organization_id: OTHER_SCHOOL,
        capability: 'BOARDING_PLACE',
      },
    ]);
    const grants = await actorDormitoryGrants(prisma, TENANT, ACTOR, {
      tenantWide: false,
      organizationIds: [SCHOOL, OTHER_SCHOOL],
    });
    expect(grants.place.size).toBe(0);
  });

  it('BP-BOARDING-PLACE-AC-001: stored statuses map onto a closed set', () => {
    expect(placementListStatus('occupied')).toBe('ACTIVE');
    expect(placementListStatus('pending')).toBe('RESERVED');
    expect(placementListStatus('vacated')).toBe('ENDED');
    expect(placementListStatus(null)).toBe('UNKNOWN');
  });
});
