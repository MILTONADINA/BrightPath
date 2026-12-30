import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  refusals,
  SCHOOL,
  SIBLING,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { governanceApp } from './research-governance.spec-helper';

const CAPABILITY = 'research.family_activation.manage';
const URL = '/university/research/governance/family-activations';
const BODY = {
  organization_id: SCHOOL,
  family: 'BP-RESEARCH-001',
  profile_version: 'p1',
};

describe('FR-028 research family activation lifecycle', () => {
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
  const rows = () => world.rows('research_family_activations');
  const audits = () => world.rows('audit_logs').map((row) => row.action);

  it('admits the grant holder to create, list and revoke, audited', async () => {
    await start();
    world.named(CAPABILITY);
    const created = await create().expect(201);
    const listed = await http()
      .get(URL)
      .query({ organization_id: SCHOOL })
      .expect(200);
    expect(listed.body.data).toHaveLength(1);
    const ended = await http()
      .post(`${URL}/${created.body.id}/revoke`)
      .expect(200);
    expect(ended.body.revoked_at).toEqual(expect.any(String));
    const again = await http()
      .post(`${URL}/${created.body.id}/revoke`)
      .expect(200);
    expect(again.body.revoked_at).toBe(ended.body.revoked_at);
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

  it('never activates a revoked profile version again', async () => {
    await start();
    world.named(CAPABILITY);
    const first = await create().expect(201);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await http().post(`${URL}/${first.body.id}/revoke`).expect(200);
    await create().expect(409);
  });

  it('ends the earlier activation when a new profile version starts', async () => {
    await start();
    world.named(CAPABILITY);
    await create().expect(201);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await create({ ...BODY, profile_version: 'p2' }).expect(201);
    expect(rows().map((row) => Boolean(row.revoked_at))).toEqual([true, false]);
  });

  it('refuses a school outside the grant and an unknown family', async () => {
    await start();
    world.named(CAPABILITY);
    await create({ ...BODY, organization_id: SIBLING }).expect(404);
    await create({ ...BODY, family: 'BP-OTHER-001' }).expect(400);
    expect(rows()).toHaveLength(0);
  });
});
