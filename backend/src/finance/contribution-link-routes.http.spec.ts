/**
 * J175 AC1 / AC2: the finance link routes through their guard chain, against
 * the stored rows of restricted-fund-world.spec-helper.ts.
 */
import { INestApplication } from '@nestjs/common';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import { ErrorCode } from '../common/errors/error-codes';
import {
  appOver,
  id,
  named,
  OTHER_TENANT,
  type Row,
  SCHOOL,
  server,
  SIBLING,
  staff,
  type World,
} from './restricted-fund-world.spec-helper';

const LINKS = '/alumni/contributions/finance-links';
const LINK = 'alumni.contribution.link-finance';
const DENIED = ErrorCode.ALUMNI_CONTRIBUTION_CAPABILITY_DENIED;

// A stored grant answers only for a member of the school's staff (FR-072).
const holder = () => [staff, named(LINK)];
const link = (over: Row = {}) => ({
  alumni_id: id(11),
  relationship_version_id: id(12),
  finance_settlement_id: id(101),
  currency: 'KES',
  intent_id: 'link-intent-1',
  ...over,
});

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
  const built = await appOver({
    linkGift: true,
    linkedLedger: true,
    ...world,
  });
  running.push(built.app);
  const send = async (body: Row = link(), key?: string) => {
    const agent = server(built.app).post(LINKS);
    if (key) agent.set('Idempotency-Key', key);
    const answer = await agent.send(body);
    return { status: answer.status, body: answer.body as Row };
  };
  const list = async (school = SCHOOL) => {
    const answer = await server(built.app)
      .get(`${LINKS}/payments`)
      .query({ organization_id: school });
    return { status: answer.status, body: answer.body as Row };
  };
  return { ...built, send, list };
}

describe('J175 AC1: who may list and link', () => {
  it('a holder with no role lists the payment and links it', async () => {
    const app = await open({ grants: holder() });
    expect((await app.list()).body.data).toMatchObject([
      { finance_settlement_id: id(101), amount: '1000.00' },
    ]);
    expect((await app.send()).status).toBe(201);
    expect((await app.list()).body.data).toEqual([]);
  });

  it.each<[string, World, number]>([
    ['no grant', { grants: [] }, 403],
    ['a role label only', { grants: [staff], noRoleLabel: false }, 403],
    [
      'a grant of another tenant',
      { grants: [staff, named(LINK, { tenant_id: OTHER_TENANT })] },
      403,
    ],
    [
      'a grant at another school',
      {
        grants: [
          { ...staff, organization_id: SIBLING },
          named(LINK, { organization_id: SIBLING }),
        ],
      },
      404,
    ],
    ['a support session', { grants: holder(), impersonated: true }, 403],
  ])('%s links nothing', async (_who, world, status) => {
    const app = await open(world);
    expect((await app.send()).status).toBe(status);
    // The list answers for the school the alumnus belongs to, too.
    expect((await app.list()).status).toBe(status);
  });

  it('asks for the second factor, then links once on the same key', async () => {
    const app = await open({ grants: holder(), factor: false });
    const refused = await app.send(link(), 'key-link-0001');
    expect(refused.status).toBe(403);
    expect(refused.body.code).toBe(ErrorCode.SECURITY_STEP_UP_REQUIRED);
    app.session.factor = true;
    expect((await app.send(link(), 'key-link-0001')).status).toBe(201);
  });

  it('refuses the alumnus linking their own record', async () => {
    const app = await open({
      grants: [
        { ...staff, principal_id: id(14) },
        named(LINK, { principal_id: id(14) }),
      ],
    });
    app.session.person = id(14);
    expect((await app.send()).status).toBe(403);
  });

  it('reads the grant again behind the lock, and frees the key', async () => {
    const grants = holder();
    let revoke = true;
    const app = await open({
      grants,
      atTransaction: () => {
        if (revoke) grants.splice(1);
      },
    });
    const refused = await app.send(link(), 'key-link-0002');
    expect(refused).toMatchObject({ status: 403, body: { code: DENIED } });
    revoke = false;
    grants.push(named(LINK));
    expect((await app.send(link(), 'key-link-0002')).status).toBe(201);
  });

  it('reads the second factor again behind the lock', async () => {
    let lapse = true;
    const app = await open({
      grants: holder(),
      atTransaction: () => {
        if (lapse) app.session.factor = false;
      },
    });
    expect((await app.send()).status).toBe(403);
    lapse = false;
    app.session.factor = true;
    expect((await app.send()).status).toBe(201);
  });

  it('refuses a stored answer once the grant is gone', async () => {
    const grants = holder();
    const app = await open({ grants });
    expect((await app.send(link(), 'key-link-0003')).status).toBe(201);
    grants.splice(1);
    expect((await app.send(link(), 'key-link-0003')).status).toBe(403);
  });
});

describe('J175 AC2: one link for one request', () => {
  it('the same request twice links once, with and without the header', async () => {
    const app = await open({ grants: holder() });
    const first = await app.send();
    const again = await app.send();
    expect([first.status, again.status]).toEqual([201, 201]);
    expect(again.body).toEqual(first.body);
  });

  it('refuses another request for a linked payment with a sentence', async () => {
    const app = await open({ grants: holder() });
    await app.send();
    expect(await app.send(link({ intent_id: 'other' }))).toMatchObject({
      status: 409,
      body: {
        code: 'finance_reference_already_linked',
        message: 'This payment is already linked to a contribution.',
      },
    });
  });

  it('refuses the same intent with other content', async () => {
    const app = await open({
      grants: holder(),
      gifts: [
        { n: 1, amount: '1000.00' },
        { n: 2, amount: '1000.00' },
      ],
    });
    await app.send();
    const other = await app.send(link({ finance_settlement_id: id(102) }));
    expect(other.status).not.toBe(201);
  });

  it('a refusal before the write frees the key', async () => {
    const app = await open({ grants: holder() });
    const refused = await app.send(link({ currency: 'USD' }), 'key-link-0004');
    expect(refused.status).toBe(422);
    expect((await app.send(link(), 'key-link-0004')).status).toBe(201);
  });
});
