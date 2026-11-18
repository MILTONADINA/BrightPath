import { actorDormitoryGrants } from './boarding-placement-list.helper';

/**
 * The dormitory lookup in actorDormitoryGrants carries an explicit top-level
 * `take` equal to the number of DISTINCT dormitory ids it asks for (id is
 * unique, so the bound never truncates).
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const D1 = '33333333-3333-4333-8333-333333333331';
const D2 = '33333333-3333-4333-8333-333333333332';
const D3 = '33333333-3333-4333-8333-333333333333';

function fake(
  placement: Array<Record<string, unknown>>,
  welfare: Array<Record<string, unknown>>,
) {
  const dormitoriesFindMany = jest.fn(
    async (args: { where: { id: { in: string[] } } }) =>
      args.where.id.in.map((id) => ({ id, organization_id: SCHOOL })),
  );
  const db = {
    boarding_placement_assignments: {
      findMany: jest.fn(async () => placement),
    },
    boarding_welfare_assignments: { findMany: jest.fn(async () => welfare) },
    dormitories: { findMany: dormitoriesFindMany },
  };
  return { db: db as never, dormitoriesFindMany };
}

const row = (dormitory_id: string, capability: string) => ({
  dormitory_id,
  organization_id: SCHOOL,
  capability,
});
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

describe('actorDormitoryGrants dormitory read take', () => {
  it('takes exactly the number of distinct dormitory ids and returns every grant', async () => {
    const { db, dormitoriesFindMany } = fake(
      [
        row(D1, 'BOARDING_PLACE'),
        row(D2, 'BOARDING_OCCUPANCY'),
        row(D1, 'BOARDING_OCCUPANCY'), // duplicate dormitory, collapses in the id set
      ],
      [row(D3, 'WELFARE_READ')],
    );
    const grants = await actorDormitoryGrants(db, TENANT, ACTOR, SCOPE);
    expect(dormitoriesFindMany).toHaveBeenCalledTimes(1);
    const args = dormitoriesFindMany.mock.calls[0][0] as unknown as {
      take: number;
      where: { id: { in: string[] } };
    };
    expect(args.where.id.in).toHaveLength(3);
    expect(args.take).toBe(3);
    expect([...grants.place.keys()]).toEqual([D1]);
    expect([...grants.occupancy.keys()].sort()).toEqual([D1, D2]);
    expect([...grants.welfareRead.keys()]).toEqual([D3]);
  });

  it('never reaches the dormitory read with no grant rows', async () => {
    const { db, dormitoriesFindMany } = fake([], []);
    const grants = await actorDormitoryGrants(db, TENANT, ACTOR, SCOPE);
    expect(dormitoriesFindMany).not.toHaveBeenCalled();
    expect(
      grants.place.size + grants.occupancy.size + grants.welfareRead.size,
    ).toBe(0);
  });
});
