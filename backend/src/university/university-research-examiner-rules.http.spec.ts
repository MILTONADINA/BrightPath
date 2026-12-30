import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  refusals,
  SCHOOL,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { governanceApp, PROGRAMME } from './research-governance.spec-helper';

const CAPABILITY = 'research.examiner_rule.manage';
const URL = '/university/research/governance/examiner-rules';
const BODY = {
  programme_id: PROGRAMME,
  version: 2,
  external_examiner_required: true,
  viva_required: false,
};

describe('FR-027 examiner rule lifecycle', () => {
  let world: GrantWorld;
  let app: INestApplication;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());
  afterEach(() => app.close());

  const start = async (options?: Parameters<typeof governanceApp>[0]) => {
    ({ world, app } = await governanceApp(options));
  };
  const http = () => request(app.getHttpServer());
  const create = (body: object = BODY) => http().post(URL).send(body);
  const rows = () => world.rows('examiner_rules');
  const audits = () => world.rows('audit_logs').map((row) => row.action);

  it('admits the grant holder to create, list and end, audited', async () => {
    await start();
    world.named(CAPABILITY);
    const created = await create().expect(201);
    const listed = await http()
      .get(URL)
      .query({ organization_id: SCHOOL })
      .expect(200);
    expect(listed.body.data).toHaveLength(1);
    const ended = await http()
      .post(`${URL}/${created.body.id}/end`)
      .expect(200);
    expect(ended.body.valid_to).toEqual(expect.any(String));
    const again = await http()
      .post(`${URL}/${created.body.id}/end`)
      .expect(200);
    expect(again.body.valid_to).toBe(ended.body.valid_to);
    expect(audits()).toHaveLength(2);
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    await start();
    arrange(world);
    const created = await create();
    expect([403, 404]).toContain(created.status);
    const listed = await http().get(URL).query({ organization_id: SCHOOL });
    expect([403, 404]).toContain(listed.status);
    expect(rows()).toHaveLength(0);
  });

  it('asks for the second factor', async () => {
    await start({ elevated: false });
    world.named(CAPABILITY);
    const response = await create().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(rows()).toHaveLength(0);
  });

  it('refuses an impersonated request although the subject holds the grant', async () => {
    await start({ user: { actorSub: 'support-agent' } });
    world.named(CAPABILITY);
    await create().expect(403);
    expect(rows()).toHaveLength(0);
  });

  it('refuses a list longer than 100', async () => {
    await start();
    world.named(CAPABILITY);
    await http()
      .get(URL)
      .query({ ...{ organization_id: SCHOOL }, limit: 101 })
      .expect(400);
  });

  it('states both requirements and never goes back in version', async () => {
    await start();
    world.named(CAPABILITY);
    await create({ programme_id: PROGRAMME, version: 1 }).expect(400);
    await create().expect(201);
    await create().expect(201);
    await create({ ...BODY, viva_required: true }).expect(409);
    await create({ ...BODY, version: 1 }).expect(409);
    expect(rows()).toHaveLength(1);
  });

  it('ends every earlier open version at a new publication', async () => {
    await start();
    world.named(CAPABILITY);
    await create().expect(201);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await create({ ...BODY, version: 3 }).expect(201);
    expect(rows().map((row) => Boolean(row.valid_to))).toEqual([true, false]);
  });
});
