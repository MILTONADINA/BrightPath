import { CounselingShareRecheckService } from './counseling-share-recheck.service';

/** learnersOf: explicit `take` on the case and referral reads (id is unique). */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const scope = { tenantId: TENANT, organizationId: ORG };
type Args = { where: { id: { in: string[] } }; take?: number };

const share = (id: string, case_id: string) => ({
  id,
  case_id,
  shared_by: 's',
  recipient_principal_id: 'r',
});

function run(shares: ReturnType<typeof share>[], knownCases: string[]) {
  const casesFindMany = jest.fn(async (a: Args) =>
    a.where.id.in
      .filter((id) => knownCases.includes(id))
      .map((id) => ({ id, referral_id: `ref-${id}` })),
  );
  const referralsFindMany = jest.fn(async (a: Args) =>
    a.where.id.in.map((id) => ({ id, learner_id: `learner-${id}` })),
  );
  const db = {
    counseling_cases: { findMany: casesFindMany },
    counseling_referrals: { findMany: referralsFindMany },
  };
  const svc = new CounselingShareRecheckService({} as never, {} as never);
  const learnersOf = (
    svc as unknown as {
      learnersOf: (
        db: unknown,
        scope: unknown,
        shares: unknown,
      ) => Promise<Map<string, string>>;
    }
  ).learnersOf.bind(svc);
  return {
    out: learnersOf(db, scope, shares),
    casesFindMany,
    referralsFindMany,
  };
}

describe('CounselingShareRecheckService.learnersOf bounded reads', () => {
  it('takes distinct caseIds.length then cases.length, and resolves every learner', async () => {
    const { out, casesFindMany, referralsFindMany } = run(
      [
        share('s1', 'c1'),
        share('s2', 'c2'),
        share('s3', 'c1'),
        share('s4', 'c3'),
      ],
      ['c1', 'c2', 'c3'],
    );
    const map = await out;
    expect((casesFindMany.mock.calls[0][0] as Args).take).toBe(3);
    expect((referralsFindMany.mock.calls[0][0] as Args).take).toBe(3);
    expect([...map.entries()].sort()).toEqual([
      ['c1', 'learner-ref-c1'],
      ['c2', 'learner-ref-c2'],
      ['c3', 'learner-ref-c3'],
    ]);
  });

  it('referral take follows cases actually found (unknown case shrinks it)', async () => {
    const { out, casesFindMany, referralsFindMany } = run(
      [share('s1', 'c1'), share('s2', 'c2'), share('s3', 'c3')],
      ['c1', 'c3'],
    );
    const map = await out;
    expect((casesFindMany.mock.calls[0][0] as Args).take).toBe(3);
    expect((referralsFindMany.mock.calls[0][0] as Args).take).toBe(2);
    expect([...map.keys()].sort()).toEqual(['c1', 'c3']);
  });

  it('no shares: returns an empty map without reaching either query', async () => {
    const { out, casesFindMany, referralsFindMany } = run([], []);
    expect((await out).size).toBe(0);
    expect(casesFindMany).not.toHaveBeenCalled();
    expect(referralsFindMany).not.toHaveBeenCalled();
  });
});
