/**
 * features/feature-48 SL-1 to SL-4 (BP-FUND-ALLOCATION-SETTLEMENT-LIST-001,
 * PROVISIONAL): the settlements a person picks from, and the write-time checks.
 * The routes, guards, grant source and stand-ins are those of
 * restricted-fund-world.spec-helper.ts.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  allocated,
  appOver,
  ask,
  FUND,
  type Gift,
  HOLDER,
  id,
  named,
  OTHER_TENANT,
  type Row,
  SCHOOL,
  server,
  SIBLING,
  staff,
  TENANT,
  type World,
} from './restricted-fund-world.spec-helper';

const LIST = '/finance/fund-allocations/settlements';

interface Option {
  settlement_id: string;
  contribution_family_id: string;
  receipt_number: string;
  payment_date: string;
  currency: string;
  settled_minor: string | null;
  remaining_minor: string | null;
  blocked: string | null;
}
interface Body {
  code?: string;
  data: Option[];
  next_cursor: string | null;
}

async function list(world: World = {}, query: Row = {}) {
  const built = await appOver(world);
  try {
    const answer = await server(built.app)
      .get(LIST)
      .query({ organization_id: SCHOOL, ...query });
    return { status: answer.status, body: answer.body as Body };
  } finally {
    await built.app.close();
  }
}

const answerOf = (answer: { status: number; body: unknown }) => ({
  status: answer.status,
  code: (answer.body as { code?: string }).code,
});

describe('SL-1 the settlements offered', () => {
  it('lists the settled donations of the school with their unallocated remainder', async () => {
    const answer = await list({
      gifts: [
        { n: 1, amount: '1000.00' },
        { n: 2, amount: '500.00' },
        { n: 3, amount: '200.00' },
      ],
      allocations: [allocated(1, 30_000n), allocated(3, 20_000n)],
      refunds: [
        {
          tenant_id: TENANT,
          payment_id: id(101),
          amount: new Prisma.Decimal('100.00'),
          currency: 'KES',
          status: 'processed',
          deleted_at: null,
        },
      ],
      reversals: [
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          payment_id: id(102),
          amount: new Prisma.Decimal('50.00'),
          currency: 'KES',
          status: 'applied',
        },
      ],
    });
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
      data: [
        {
          settlement_id: id(101),
          contribution_family_id: id(201),
          receipt_number: 'RCP-1',
          payment_date: '2026-12-01',
          currency: 'KES',
          settled_minor: '100000',
          remaining_minor: '60000',
          blocked: null,
        },
        expect.objectContaining({
          settlement_id: id(102),
          remaining_minor: '45000',
        }),
      ],
    });
  });

  it.each<[string, Partial<Gift>]>([
    ['another school', { school: SIBLING }],
    ['another tenant', { tenant: OTHER_TENANT }],
    ['a pending payment', { status: 'pending' }],
    ['a deleted payment', { deleted: true }],
    ['a contribution not received', { state: 'PLEDGED' }],
  ])('leaves out %s', async (_case, over) => {
    const answer = await list({ gifts: [{ n: 1, amount: '10.00', ...over }] });
    expect(answer).toEqual({
      status: 200,
      body: { pagination: 'LIVE_KEYSET', data: [], next_cursor: null },
    });
  });
});

describe('SL-2 who may read, and pages', () => {
  it.each<[string, World, number, string | undefined]>([
    ['no grant', { grants: [staff] }, 403, ErrorCode.ALUMNI_CAPABILITY_MISSING],
    [
      'the correction grant alone',
      { grants: [staff, named('finance.fund.correct')] },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'a grant of another tenant',
      {
        grants: [
          staff,
          named('finance.fund.allocate', { tenant_id: OTHER_TENANT }),
        ],
      },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'a support session',
      { impersonated: true },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'a holder whose session proved no second factor (AO-7)',
      { factor: false },
      403,
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
    ],
  ])('refuses %s', async (_case, world, status, code) => {
    const answer = await list(world);
    expect({ status: answer.status, code: answer.body.code }).toEqual({
      status,
      code,
    });
    expect(answer.body.data).toBeUndefined();
  });

  it('admits a holder of the stored grant alone, with no role label (AO-7)', async () => {
    expect((await list({ noRoleLabel: true })).status).toBe(200);
  });

  it('refuses another school as not found, at the guard', async () => {
    const answer = await list({}, { organization_id: SIBLING });
    expect(answer).toMatchObject({
      status: 404,
      body: { message: 'School not found' },
    });
  });

  it('pages by key, and a page with nothing left to allocate still continues', async () => {
    const world = {
      gifts: [
        { n: 1, amount: '1.00' },
        { n: 2, amount: '2.00' },
      ],
      allocations: [allocated(1, 100n)],
    };
    const first = await list(world, { limit: 1 });
    expect(first.body).toEqual({
      pagination: 'LIVE_KEYSET',
      data: [],
      next_cursor: id(201),
    });
    const second = await list(world, { limit: 1, after: id(201) });
    expect(second.body.data.map((row) => row.receipt_number)).toEqual([
      'RCP-2',
    ]);
    expect(second.body.next_cursor).toBeNull();
  });

  it('refuses a page above 100', async () => {
    expect((await list({}, { limit: 101 })).status).toBe(400);
  });
});

describe('SL-3 the remainder and the fund at write time', () => {
  it('AC2 never spends a pledge as a settled donation', async () => {
    const built = await appOver({
      gifts: [{ n: 1, amount: '10.00', state: 'PLEDGED' }],
    });
    try {
      const answer = await server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('100'));
      expect(answer.status).toBe(422);
      expect(built.allocations).toHaveLength(0);
    } finally {
      await built.app.close();
    }
  });
  it('refuses a second allocation above the remainder', async () => {
    const built = await appOver({});
    const post = (body: Row) =>
      server(built.app).post('/finance/fund-allocations').send(body);
    try {
      expect((await post(ask('70000'))).status).toBe(201);
      expect(answerOf(await post(ask('30001')))).toEqual({
        status: 409,
        code: ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED,
      });
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });

  it('admits one of two racing requests for the same remainder', async () => {
    const built = await appOver({});
    const post = (tag: string) =>
      server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('70000', { tag }));
    try {
      const answers = await Promise.all([post('first'), post('other')]);
      expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });

  it('answers a request that races itself with one allocation', async () => {
    const built = await appOver({});
    const post = () =>
      server(built.app).post('/finance/fund-allocations').send(ask('70000'));
    try {
      const answers = await Promise.all([post(), post()]);
      expect(answers.map((answer) => answer.status)).toEqual([201, 201]);
      expect(answers[1].body).toEqual(answers[0].body);
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });

  it('holds the fund under a share lock while it decides, in the tenant and school', async () => {
    const built = await appOver({});
    try {
      await server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('100'));
      expect(built.statements).toContainEqual(
        `SELECT id FROM restricted_funds WHERE id = ?::uuid AND tenant_id = ?::uuid AND organization_id = ?::uuid FOR SHARE | ${FUND},${TENANT},${SCHOOL}`,
      );
    } finally {
      await built.app.close();
    }
  });
});

describe.each(['TND', 'LYD'])('SL-4 %s is not allocated', (currency) => {
  const world = {
    gifts: [{ n: 1, amount: '2500.50', currency }],
    fundCurrency: currency,
  };
  const refused = {
    status: 422,
    code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
  };

  it('is marked in the list with no amount', async () => {
    const answer = await list(world);
    expect(answer.body.data).toEqual([
      expect.objectContaining({
        currency,
        settled_minor: null,
        remaining_minor: null,
        blocked: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      }),
    ]);
  });

  it('is refused at allocation and nothing is stored', async () => {
    const built = await appOver(world);
    try {
      const answer = await server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('1000', { currency }));
      expect(answerOf(answer)).toEqual(refused);
      expect(built.allocations).toEqual([]);
    } finally {
      await built.app.close();
    }
  });

  it('is refused at correction and nothing is stored', async () => {
    const built = await appOver({
      ...world,
      grants: [...HOLDER, named('finance.fund.correct')],
      allocations: [{ ...allocated(1, 1000n), currency }],
    });
    try {
      const answer = await server(built.app)
        .post(`/finance/fund-allocations/${id(301)}/corrections`)
        .send({
          intent_id: 'intent-correct-1',
          organization_id: SCHOOL,
          delta_minor: '-500',
          reason: 'fix',
        });
      expect(answerOf(answer)).toEqual(refused);
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });
});
