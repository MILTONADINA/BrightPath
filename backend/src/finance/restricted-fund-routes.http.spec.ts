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
  ) => {
    const agent = server(built.app)[method](path);
    if (key) agent.set('Idempotency-Key', key);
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
