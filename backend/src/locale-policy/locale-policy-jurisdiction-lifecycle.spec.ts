import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveJurisdiction } from '../settings/locale-policy.helper';
import { CONTROL_PLANE_AUTHORITY } from './locale-policy-authority.ports';
import { LocalePolicyJurisdictionLifecycleController } from './locale-policy-jurisdiction-lifecycle.controller';
import { jurisdictionScenarios } from './locale-policy-jurisdiction-lifecycle.scenarios.spec-helper';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import { lifecycleApp } from './locale-policy-lifecycle-app.spec-helper';
import { memoryDb } from './locale-policy-memory-db.spec-helper';
import {
  APPROVER,
  DRAFTER,
  operators,
} from './locale-policy-variant-lifecycle.scenarios.spec-helper';

const uniques = {
  jurisdiction_profiles: [['tenant_id', 'matrix_version']],
  jurisdiction_profile_publications: [['draft_id'], ['supersedes_profile_id']],
  locale_policy_jurisdiction_intents: [
    ['tenant_id', 'actor_id', 'operation', 'intent_id'],
  ],
};

// No unique key here: a row of another tenant that the schema's keys would
// refuse shows that the predicates alone keep the tenants apart.
describe('J127 tenant predicates the schema also enforces', () => {
  it('[LC-007] publication rows of another tenant never decide this tenant', async () => {
    const memory = memoryDb();
    const prisma = await prismaStub(memory.db);
    const [tenant, other] = [randomUUID(), randomUUID()];
    memory.rowsOf('tenants').push({ id: tenant }, { id: other });
    const service = new LocalePolicyJurisdictionLifecycleService(
      prisma,
      operators,
    );
    const draft = await service.draft(DRAFTER, {
      intent_id: 'intent-planted-0001',
      tenant_id: tenant,
      country_code: 'ZZ',
      matrix_version: 'test-1',
      rights_deadline_policy_ref: 'test-matrix#rights',
      retention_policy_ref: 'test-matrix#retention',
      effective_from: '2026-01-01T00:00:00.000Z',
      reason: 'synthetic test record',
    });
    const planted = {
      tenant_id: other,
      effective_from: new Date('2999-01-01T00:00:00.000Z'),
    };
    const publications = memory.rowsOf('jurisdiction_profile_publications');
    publications.push({
      ...planted,
      id: randomUUID(),
      draft_id: draft.id,
      profile_id: randomUUID(),
      supersedes_profile_id: null,
    });
    const published = await service.publish(APPROVER, draft.id, {
      intent_id: 'intent-planted-0002',
      tenant_id: tenant,
      decision_ref: 'DEC',
    });
    publications.push({
      ...planted,
      id: randomUUID(),
      draft_id: randomUUID(),
      profile_id: published.profile_id,
      supersedes_profile_id: null,
    });
    const inForce = await resolveJurisdiction(prisma, tenant);
    expect(inForce?.matrix_version).toBe('test-1');
  });
});

describe('J127 jurisdiction profile lifecycle', () => {
  const memory = memoryDb(uniques);
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = await prismaStub(memory.db);
  });
  jurisdictionScenarios(
    () => prisma,
    async () => {
      const id = randomUUID();
      memory.rowsOf('tenants').push({ id });
      return id;
    },
  );
});

describe('J127 jurisdiction profile routes', () => {
  const apps: INestApplication[] = [];
  const tenant = randomUUID();
  const make = async (admit: boolean, ...others: string[]) => {
    const memory = memoryDb(uniques);
    memory.rowsOf('tenants').push(...[tenant, ...others].map((id) => ({ id })));
    const app = await lifecycleApp({
      controller: LocalePolicyJurisdictionLifecycleController,
      providers: [
        LocalePolicyJurisdictionLifecycleService,
        { provide: CONTROL_PLANE_AUTHORITY, useValue: operators },
      ],
      db: memory.db,
      principal: () => ({ sub: DRAFTER }),
      admit,
    });
    apps.push(app);
    return app.getHttpServer();
  };
  afterAll(() => Promise.all(apps.map((a) => a.close())));

  const base = '/platform/jurisdiction-profiles';
  const body = {
    intent_id: 'intent-route-0001',
    tenant_id: tenant,
    country_code: 'ZZ',
    matrix_version: 'test-1',
    rights_deadline_policy_ref: 'test-matrix#rights',
    retention_policy_ref: 'test-matrix#retention',
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'synthetic test record',
  };

  it('[AC5] drafts and lists over HTTP; the drafter cannot publish', async () => {
    const server = await make(true);
    const draft = await request(server)
      .post(`${base}/drafts`)
      .send(body)
      .expect(201);
    await request(server)
      .post(`${base}/drafts/${draft.body.id}/publish`)
      .send({
        intent_id: 'intent-route-0002',
        tenant_id: tenant,
        decision_ref: 'DEC',
      })
      .expect(403);
    const list = await request(server)
      .get(`${base}/drafts?tenant_id=${tenant}&limit=100`)
      .expect(200);
    expect(list.body.data).toHaveLength(1);
    await request(server).get(`${base}?tenant_id=${tenant}`).expect(200);
  });

  it('[LC-007] another tenant cannot read, publish or replay through the routes', async () => {
    const other = randomUUID();
    const server = await make(true, other);
    const post = (path: string, send: object) =>
      request(server).post(`${base}${path}`).send(send);
    const mine = await post('/drafts', body).expect(201);
    // The same intent id under the other tenant is that tenant's own write.
    const theirs = await post('/drafts', {
      ...body,
      tenant_id: other,
    }).expect(201);
    expect(theirs.body.tenant_id).toBe(other);
    expect(theirs.body.id).not.toBe(mine.body.id);
    const listed = await request(server)
      .get(`${base}/drafts?tenant_id=${other}`)
      .expect(200);
    expect(listed.body.data.map((row: { id: string }) => row.id)).toEqual([
      theirs.body.id,
    ]);
    await post(`/drafts/${mine.body.id}/publish`, {
      intent_id: 'intent-route-0007',
      tenant_id: other,
      decision_ref: 'DEC',
    }).expect(404);
  });

  it('[AC5] refuses malformed input, an oversized page and a mismatched key', async () => {
    const server = await make(true);
    for (const bad of [
      { ...body, tenant_id: 'tenant' },
      { ...body, country_code: 'zzz' },
      { ...body, retention_policy_ref: '' },
      { ...body, effective_from: 'tomorrow' },
      { ...body, retention_days: 30 },
    ])
      await request(server).post(`${base}/drafts`).send(bad).expect(400);
    await request(server).get(`${base}/drafts`).expect(400);
    await request(server)
      .get(`${base}?tenant_id=${tenant}&limit=101`)
      .expect(400);
    await request(server)
      .post(`${base}/drafts`)
      .set('Idempotency-Key', 'another-key-value')
      .send(body)
      .expect(400);
    await request(server)
      .post(`${base}/drafts/${randomUUID()}/publish`)
      .set('Idempotency-Key', 'another-key-value')
      .send({
        intent_id: 'intent-route-0005',
        tenant_id: tenant,
        decision_ref: 'DEC',
      })
      .expect(400);
  });

  it.each([
    ['a test runtime', undefined],
    ['a release runtime', '1'],
  ])('[AC5] every route is refused in %s', async (_name, vercel) => {
    const server = await make(false);
    const previous = process.env.VERCEL;
    if (vercel) process.env.VERCEL = vercel;
    for (const call of [
      () => request(server).post(`${base}/drafts`).send(body),
      () => request(server).post(`${base}/drafts/${randomUUID()}/publish`),
      () => request(server).get(`${base}/drafts?tenant_id=${tenant}`),
      () => request(server).get(`${base}?tenant_id=${tenant}`),
    ]) {
      const res = await call().expect(404);
      expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
    }
    if (previous === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previous;
  });
});
