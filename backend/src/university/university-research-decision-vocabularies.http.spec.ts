import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  refusals,
  SCHOOL,
  SIBLING,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import {
  governanceApp,
  PROGRAMME,
  SIBLING_PROGRAMME,
} from './research-governance.spec-helper';

const CAPABILITY = 'research.decision_vocabulary.manage';
const URL = '/university/research/governance/decision-vocabularies';
const BODY = {
  programme_id: PROGRAMME,
  version: 'v1',
  labels: ['pass', 'fail'],
};

describe('FR-026 decision vocabulary lifecycle', () => {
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
  const rows = () => world.rows('decision_vocabularies');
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

  it('keeps a version immutable', async () => {
    await start();
    world.named(CAPABILITY);
    const first = await create().expect(201);
    const replay = await create().expect(201);
    expect(replay.body.id).toBe(first.body.id);
    await create({ ...BODY, labels: ['other'] }).expect(409);
    expect(rows()).toHaveLength(1);
  });

  it('refuses a programme of a school outside the grant', async () => {
    await start();
    world.named(CAPABILITY);
    await create({ ...BODY, programme_id: SIBLING_PROGRAMME }).expect(404);
    await http().get(URL).query({ organization_id: SIBLING }).expect(404);
    expect(rows()).toHaveLength(0);
  });
});
