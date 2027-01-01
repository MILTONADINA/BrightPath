/**
 * features/feature-48 AO-7, SL-6 and the restricted fund lifecycle (J175): the
 * routes, guards, grant source and stand-ins are those of
 * restricted-fund-world.spec-helper.ts. Holders carry stored grants only,
 * except where a case names a role label.
 */
import { INestApplication } from '@nestjs/common';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import { ErrorCode } from '../common/errors/error-codes';
import {
  allocated,
  appOver,
  ask,
  fund,
  FUND,
  grant,
  id,
  named,
  OTHER_PERSON,
  OTHER_TENANT,
  PERSON,
  type Row,
  SCHOOL,
  server,
  SIBLING,
  staff,
  type World,
} from './restricted-fund-world.spec-helper';

const FUNDS = '/finance/restricted-funds';
const ALLOCATE = '/finance/fund-allocations';
const CORRECT = `${ALLOCATE}/${id(301)}/corrections`;
const LINKS = '/alumni/contributions/finance-links';

const both = (principal: string): Row[] => [
  grant(`staff-${principal}`, {
    role: 'finance_approver',
    principal_id: principal,
  }),
  named('finance.fund.allocate', {
    id: `a-${principal}`,
    principal_id: principal,
  }),
  named('finance.fund.correct', {
    id: `c-${principal}`,
    principal_id: principal,
  }),
];
const ALLOCATOR = [staff, named('finance.fund.allocate')];
const CORRECTOR = [staff, named('finance.fund.correct')];

let running: INestApplication[] = [];
afterEach(async () => {
  await Promise.all(running.map((app) => app.close()));
  running = [];
});

beforeAll(() => {
  process.env[API_REPLAY_WINDOW_ENV] = String(24 * 3_600_000);
  process.env[API_REPLAY_RETENTION_ENV] = String(48 * 3_600_000);
});

async function open(world: World) {
  const built = await appOver(world);
  running.push(built.app);
  const call = async (
    method: 'get' | 'post' | 'patch',
    path: string,
    body: Row = {},
    key?: string,
    headers: Record<string, string> = {},
  ) => {
    const agent = server(built.app)[method](path);
    if (key) agent.set('Idempotency-Key', key);
    agent.set(headers);
    const answer =
      method === 'get' ? await agent.query(body) : await agent.send(body);
    const read = answer.body as Row;
    return { status: answer.status, code: read.code, body: read };
  };
  return { ...built, call };
}

const draft = (over: Row = {}) => ({
  intent_id: 'intent-draft-1',
  organization_id: SCHOOL,
  name: 'Books',
  purpose_ref: 'purpose-new',
  currency: 'KES',
  ...over,
});
const at = (version: number) => ({
  organization_id: SCHOOL,
  expected_version: version,
});
const correction = (delta: string, tag = 'one') => ({
  intent_id: `intent-correct-${tag}`,
  organization_id: SCHOOL,
  delta_minor: delta,
  reason: 'entry error',
});

describe('J175 the restricted fund lifecycle through its routes', () => {
  it.each(['refund', 'allocation', 'race'])(
    'AC1 conserves one settlement: %s',
    async (order) => {
      const app = await open({ linkedLedger: true, refundRoutes: true });
      // Asked for and approved over the finance routes, by two people.
      const refund = async (amount = '600.00') => {
        app.session.person = PERSON;
        const asked = await app.call(
          'post',
          '/finance/refunds',
          {
            payment_id: id(101),
            amount,
            reason: 'Returned contribution',
            custody_evidence_ref: 'voucher-1',
          },
          undefined,
          {
            'idempotency-key': `refund:${id(101)}:${id(amount === '600.00' ? 71 : 73)}`,
          },
        );
        if (asked.status >= 300) throw new Error(`refund ${asked.status}`);
        app.session.person = OTHER_PERSON;
        const decided = await app.call(
          'post',
          `/finance/refunds/${String(asked.body.id)}/approve`,
        );
        app.session.person = PERSON;
        if (decided.status >= 300) throw new Error(`refund ${decided.status}`);
      };
      const allocate = (amount = '70000') =>
        app.call('post', ALLOCATE, ask(amount));
      if (order === 'refund') {
        await refund();
        expect(
          (
            await app.call('get', `${ALLOCATE}/settlements`, {
              organization_id: SCHOOL,
            })
          ).body.data,
        ).toMatchObject([{ remaining_minor: '40000' }]);
        expect((await allocate()).status).toBe(409);
        expect((await allocate('40000')).status).toBe(201);
      } else if (order === 'allocation') {
        expect((await allocate()).status).toBe(201);
        await expect(refund()).rejects.toBeDefined();
        await refund('300.00');
      } else {
        await Promise.allSettled([allocate(), refund()]);
        expect(app.allocations.length + app.adjustments.length).toBe(1);
      }
      if (order !== 'race') {
        expect(app.allocations).toMatchObject([
          { amount_minor: order === 'refund' ? 40000n : 70000n },
        ]);
        expect(app.adjustments).toMatchObject([{ status: 'applied' }]);
      }
    },
  );
  it('rejects an oversized purpose before reservation and accepts 200', async () => {
    const purpose_ref = 'x'.repeat(200);
    const app = await open({ funds: [fund({ purpose_ref })] });
    const send = (purpose: string) =>
      app.call(
        'post',
        ALLOCATE,
        { ...ask('500'), purpose_ref: purpose },
        'idem-0200',
      );
    expect((await send(`${purpose_ref}x`)).status).toBe(400);
    expect((await send(`${purpose_ref}x`)).status).toBe(400);
    expect((await send(purpose_ref)).status).toBe(201);
    expect(app.allocations).toHaveLength(1);
  });

  it('pages school allocation history for correction only', async () => {
    const app = await open({
      grants: CORRECTOR,
      allocations: [
        allocated(1, 70000n),
        { ...allocated(2, -500n), corrects_id: id(301) },
        { ...allocated(3, 20n), organization_id: SIBLING },
      ],
    });
    const query = { organization_id: SCHOOL, history: 'allocations', limit: 1 };
    const path = `${FUNDS}/${FUND}`;
    expect((await app.call('get', path, query)).body.allocations).toMatchObject(
      { data: [{ id: id(301) }], next_cursor: id(301) },
    );
    expect(
      (await app.call('get', path, { ...query, after: id(301) })).body
        .allocations,
    ).toMatchObject({ data: [{ corrects_id: id(301) }], next_cursor: null });
    expect(
      (await (await open({ grants: ALLOCATOR })).call('get', path, query))
        .status,
    ).toBe(403);
  });
  it('AC2 rechecks revocation at the write and releases a refused intent', async () => {
    const grants = [...CORRECTOR];
    let revoke = true;
    const app = await open({
      grants,
      atTransaction: () => {
        if (revoke) grants.splice(1);
      },
      funds: [fund({ status: 'DRAFT', created_by: OTHER_PERSON })],
    });
    const approve = () =>
      app.call('post', `${FUNDS}/${FUND}/approve`, at(1), 'idem-0004');
    expect((await approve()).status).toBe(403);
    expect(app.funds[0].status).toBe('DRAFT');
    revoke = false;
    grants.push(named('finance.fund.correct'));
    expect((await approve()).status).toBe(200);
    expect(app.funds[0].version).toBe(2);
  });

  it('AC2 refuses expired proof and revoked authority even on replay', async () => {
    const grants = [...ALLOCATOR];
    const app = await open({ grants, funds: [] });
    const send = () => app.call('post', FUNDS, draft(), 'idem-0003');
    expect((await send()).status).toBe(201);
    app.session.expired = true;
    expect((await send()).code).toBe(ErrorCode.SECURITY_STEP_UP_REQUIRED);
    app.session.expired = false;
    grants.pop();
    expect((await send()).status).toBe(403);
    expect(app.funds).toHaveLength(1);
  });

  it('AC3 stores one fund when the same request races itself', async () => {
    const app = await open({ grants: ALLOCATOR, funds: [] });
    // Two keys: the shared record cannot answer, only the stored request id can.
    const drafts = await Promise.all([
      app.call('post', FUNDS, draft(), 'idem-race-1'),
      app.call('post', FUNDS, draft(), 'idem-race-2'),
    ]);
    expect(drafts.map((one) => one.status)).toEqual([201, 201]);
    expect(app.funds).toHaveLength(1);
    expect(drafts[1].body).toEqual(drafts[0].body);
  });

  it('AC1 lets a correct-only holder list the draft for decision', async () => {
    const app = await open({
      grants: CORRECTOR,
      funds: [fund({ status: 'DRAFT', created_by: OTHER_PERSON })],
    });
    expect(
      (await app.call('get', FUNDS, { organization_id: SCHOOL })).status,
    ).toBe(200);
    expect(
      (await app.call('post', `${FUNDS}/${FUND}/approve`, at(1))).status,
    ).toBe(200);
  });
  it('AC1 records, links and picks a donation, corrects it, drafts, approves independently and reads the server remainder', async () => {
    const app = await open({
      grants: [
        ...both(PERSON),
        ...both(OTHER_PERSON),
        named('alumni.contribution.link-finance'),
      ],
      funds: [],
      linkGift: true,
      linkedLedger: true,
    });
    const school = { organization_id: SCHOOL };
    const offered = await app.call('get', `${LINKS}/payments`, school);
    const [payment] = offered.body.data as Row[];
    expect(payment).toMatchObject({
      finance_settlement_id: id(101),
      currency: 'KES',
    });
    const gift = (
      await app.call('post', LINKS, {
        alumni_id: payment.alumni_id,
        relationship_version_id: payment.relationship_version_id,
        finance_settlement_id: payment.finance_settlement_id,
        currency: payment.currency,
        intent_id: 'link-test-1',
      })
    ).body;
    expect(gift.state).toBe('RECEIVED_SETTLED');
    const picker = await app.call('get', `${ALLOCATE}/settlements`, school);
    expect(picker.body.data).toMatchObject([
      { contribution_family_id: gift.id },
    ]);
    const drafted = await app.call(
      'post',
      FUNDS,
      draft({ purpose_ref: 'purpose-a' }),
    );
    expect(drafted.body).toMatchObject({ name: 'Books', status: 'DRAFT' });
    const path = `${FUNDS}/${String(drafted.body.id)}/approve`;
    const allocation = {
      ...ask('500'),
      contribution_family_id: gift.id,
      fund_id: drafted.body.id,
    };
    expect((await app.call('post', ALLOCATE, allocation)).status).toBe(422);
    app.session.person = OTHER_PERSON;
    app.session.factor = false;
    expect((await app.call('post', path, at(1), 'idem-0001')).code).toBe(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
    );
    app.session.factor = true;
    expect((await app.call('post', path, at(1), 'idem-0001')).status).toBe(200);
    app.session.person = PERSON;
    expect(
      (await app.call('post', ALLOCATE, { ...allocation, fund_version: '2' }))
        .status,
    ).toBe(201);
    const listed = await app.call('get', `${ALLOCATE}/settlements`, school);
    expect(listed.body.data).toEqual([
      expect.objectContaining({ remaining_minor: '99500' }),
    ]);
    const history = await app.call(
      'get',
      `${FUNDS}/${String(drafted.body.id)}`,
      {
        ...school,
        history: 'allocations',
      },
    );
    const [made] = (history.body.allocations as { data: Row[] }).data;
    const corrected = await app.call(
      'post',
      `${ALLOCATE}/${String(made.id)}/corrections`,
      correction('-100'),
    );
    expect(corrected.status).toBe(201);
    expect(
      (await app.call('get', `${ALLOCATE}/settlements`, school)).body.data,
    ).toEqual([expect.objectContaining({ remaining_minor: '99600' })]);
  });

  it('AC2 refuses a label alone', async () => {
    const app = await open({ noRoleLabel: false, grants: [] });
    expect((await app.call('post', FUNDS, draft())).status).toBe(403);
  });

  it('draft, edit, second-person approve, read, list, close, then no allocation', async () => {
    const app = await open({
      grants: [...both(PERSON), ...both(OTHER_PERSON)],
      noRoleLabel: true,
      funds: [],
    });
    const drafted = await app.call('post', FUNDS, draft());
    expect(drafted.status).toBe(201);
    expect(drafted.body).toMatchObject({ status: 'DRAFT', version: 1 });
    const path = `${FUNDS}/${String(drafted.body.id)}`;
    const edited = await app.call('patch', path, {
      organization_id: SCHOOL,
      expected_version: 1,
      purpose_ref: 'purpose-a',
      currency: 'KES',
    });
    expect(edited.body).toMatchObject({ purpose_ref: 'purpose-a', version: 2 });

    // Nobody approves their own draft, whatever they hold.
    const own = await app.call('post', `${path}/approve`, at(2));
    expect(own).toMatchObject({ status: 409, code: ErrorCode.STALE_VERSION });

    app.session.person = OTHER_PERSON;
    const stale = await app.call('post', `${path}/approve`, at(1));
    expect(stale).toMatchObject({ status: 409, code: ErrorCode.STALE_VERSION });
    const approved = await app.call('post', `${path}/approve`, at(2));
    expect(approved.status).toBe(200);
    expect(approved.body).toMatchObject({
      status: 'ACTIVE',
      approved_by: OTHER_PERSON,
    });

    const school = { organization_id: SCHOOL };
    expect((await app.call('get', path, school)).body.status).toBe('ACTIVE');
    const listed = await app.call('get', FUNDS, school);
    expect(listed.body.data).toHaveLength(1);

    const closed = await app.call('post', `${path}/close`, at(3));
    expect(closed.body).toMatchObject({ status: 'CLOSED' });
    app.session.person = PERSON;
    const refused = await app.call('post', ALLOCATE, {
      ...ask('100'),
      fund_id: drafted.body.id,
      fund_version: '4',
    });
    expect(refused).toMatchObject({
      status: 422,
      code: ErrorCode.FINANCE_FUND_MISMATCH,
    });
    expect(app.allocations).toEqual([]);
  });

  it("refuses an edit of another person's draft", async () => {
    const app = await open({
      grants: ALLOCATOR,
      funds: [fund({ status: 'DRAFT', created_by: OTHER_PERSON })],
    });
    const answer = await app.call('patch', `${FUNDS}/${FUND}`, {
      organization_id: SCHOOL,
      expected_version: 1,
      purpose_ref: 'purpose-b',
      currency: 'KES',
    });
    expect(answer.status).toBe(409);
    expect(app.funds[0].purpose_ref).toBe('purpose-a');
  });

  const acts: Array<['post' | 'patch', string, Row]> = [
    ['post', FUNDS, draft()],
    ['post', `${FUNDS}/${FUND}/approve`, at(1)],
    ['post', `${FUNDS}/${FUND}/close`, at(1)],
  ];

  it.each<[string, Row[], number]>([
    ['the allocate grant alone approves and closes nothing', ALLOCATOR, 1],
    ['the correct grant alone drafts nothing', CORRECTOR, 0],
  ])('%s', async (_case, grants, allowedFrom) => {
    const app = await open({
      grants,
      funds: [fund({ status: 'DRAFT', created_by: OTHER_PERSON })],
    });
    const refused = allowedFrom === 1 ? acts.slice(1) : acts.slice(0, 1);
    for (const [method, path, body] of refused) {
      expect(await app.call(method, path, body)).toMatchObject({
        status: 403,
        code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
      });
    }
    expect(app.funds).toHaveLength(1);
    expect(app.funds[0].status).toBe('DRAFT');
  });

  it.each<[string, World, Row, number]>([
    ['no named grant', { grants: [staff] }, {}, 403],
    [
      'a grant of another tenant',
      {
        grants: [
          staff,
          named('finance.fund.allocate', { tenant_id: OTHER_TENANT }),
        ],
      },
      {},
      403,
    ],
    [
      'another school',
      { grants: ALLOCATOR },
      { organization_id: SIBLING },
      404,
    ],
    ['a support session', { grants: ALLOCATOR, impersonated: true }, {}, 403],
  ])(
    'a grant-only caller with %s drafts and lists nothing',
    async (_case, world, over, status) => {
      const app = await open({ ...world, noRoleLabel: true, funds: [] });
      expect((await app.call('post', FUNDS, draft(over))).status).toBe(status);
      const listed = await app.call('get', FUNDS, {
        organization_id: SCHOOL,
        ...over,
      });
      expect(listed.status).toBe(status);
      expect(app.funds).toEqual([]);
    },
  );
});

describe('SL-6 a correction and the state of the original fund', () => {
  const world = (status: string): World => ({
    grants: CORRECTOR,
    noRoleLabel: true,
    funds: [fund({ status })],
    allocations: [allocated(1, 10_000n)],
  });

  it.each(['CLOSED', 'DRAFT'])(
    'a %s fund takes no positive correction',
    async (status) => {
      const app = await open(world(status));
      expect(
        await app.call('post', CORRECT, correction('90000')),
      ).toMatchObject({ status: 422, code: ErrorCode.FINANCE_FUND_MISMATCH });
      expect(app.allocations).toHaveLength(1);
    },
  );

  it('a closed fund still takes a reduction', async () => {
    const app = await open(world('CLOSED'));
    const answer = await app.call('post', CORRECT, correction('-5000'));
    expect(answer.status).toBe(201);
    expect(app.allocations).toHaveLength(2);
  });

  it('an active fund takes a positive correction, read under a share lock', async () => {
    const app = await open(world('ACTIVE'));
    const answer = await app.call('post', CORRECT, correction('5000'));
    expect(answer.status).toBe(201);
    expect(app.statements.join('\n')).toContain('restricted_funds');
    expect(app.statements.join('\n')).toContain('FOR SHARE');
  });
});

describe('AO-7 step-up before any write, then the same intent runs once', () => {
  const seeded = () => ({
    funds: [fund()],
    allocations: [allocated(1, 10_000n)],
    gifts: [
      { n: 1, amount: '1000.00' },
      { n: 2, amount: '1000.00' },
    ],
  });
  const acts: Array<[string, Row[], 'post', string, Row, number]> = [
    ['allocate', ALLOCATOR, 'post', ALLOCATE, ask('100'), 201],
    ['correct', CORRECTOR, 'post', CORRECT, correction('-100'), 201],
    ['close', CORRECTOR, 'post', `${FUNDS}/${FUND}/close`, at(1), 200],
  ];

  describe.each([
    ['a grant-only holder', true],
    ['a role-labelled holder', false],
  ])('%s', (_who, noRoleLabel) => {
    it.each(acts)('%s', async (_act, grants, method, path, body, done) => {
      const app = await open({
        ...seeded(),
        grants,
        noRoleLabel,
        factor: false,
      });
      const before = app.allocations.length;
      const stale = await app.call(method, path, body, 'key-step-up-1');
      expect(stale).toMatchObject({
        status: 403,
        code: ErrorCode.SECURITY_STEP_UP_REQUIRED,
      });
      expect(app.allocations).toHaveLength(before);
      app.session.factor = true;
      const first = await app.call(method, path, body, 'key-step-up-1');
      expect(first.status).toBe(done);
      const replay = await app.call(method, path, body, 'key-step-up-1');
      expect(replay.status).toBe(done);
      expect(replay.body).toEqual(first.body);
      // Done exactly once: one appended row, or one version step for close.
      expect(app.allocations).toHaveLength(before + (done === 201 ? 1 : 0));
      expect(app.funds[0].version).toBe(done === 201 ? 1 : 2);
    });
  });
});
