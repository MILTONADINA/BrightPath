import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  NAMED_APPROVER,
  NoNamedApprover,
} from './locale-policy-authority.ports';
import { LocalePolicyLegalHoldController } from './locale-policy-legal-hold.controller';
import {
  approvers,
  legalHoldScenarios,
  STAFF,
} from './locale-policy-legal-hold.scenarios.spec-helper';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { lifecycleApp } from './locale-policy-lifecycle-app.spec-helper';
import { memoryDb } from './locale-policy-memory-db.spec-helper';

const uniques = {
  privacy_legal_hold_publications: [['hold_id'], ['draft_id']],
  privacy_legal_hold_lifts: [['hold_id']],
  locale_policy_effect_intents: [
    ['tenant_id', 'organization_id', 'operation', 'intent_id'],
  ],
};

describe('J128 legal hold lifecycle', () => {
  const memory = memoryDb(uniques);
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = await prismaStub(memory.db);
  });
  legalHoldScenarios(
    () => prisma,
    (tenantId = randomUUID()) =>
      Promise.resolve({ tenantId, organizationId: randomUUID() }),
  );

  it('[AC2] the default approver port refuses everyone', async () => {
    await expect(new NoNamedApprover().isNamedApprover()).resolves.toBe(false);
  });
});

describe('J128 legal hold routes', () => {
  const apps: INestApplication[] = [];
  const tenant = randomUUID();
  const school = randomUUID();
  const make = async (admit: boolean) => {
    const app = await lifecycleApp({
      controller: LocalePolicyLegalHoldController,
      providers: [
        LocalePolicyLegalHoldService,
        { provide: NAMED_APPROVER, useValue: approvers },
      ],
      db: memoryDb(uniques).db,
      principal: () => ({ sub: STAFF, tenant_id: tenant, schools: [school] }),
      admit,
    });
    apps.push(app);
    return app.getHttpServer();
  };
  afterAll(() => Promise.all(apps.map((a) => a.close())));

  const base = '/privacy/legal-holds';
  const body = {
    intent_id: 'intent-route-0001',
    organization_id: school,
    subject_ref: randomUUID(),
    ground: 'synthetic ground',
    authority: 'synthetic authority',
    reason: 'synthetic test record',
  };

  it('[AC5] drafts and lists over HTTP; the drafter cannot publish', async () => {
    const server = await make(true);
    const draft = await request(server)
      .post(`${base}/drafts`)
      .send(body)
      .expect(201);
    const refusal = await request(server)
      .post(`${base}/drafts/${draft.body.id}/publish?organization_id=${school}`)
      .send({ intent_id: 'intent-route-0002' })
      .expect(403);
    expect(refusal.body).toBeDefined();
    const list = await request(server)
      .get(`${base}/drafts?organization_id=${school}&limit=100`)
      .expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.pagination).toBe('LIVE_KEYSET');
    await request(server).get(`${base}?organization_id=${school}`).expect(200);
    await request(server)
      .post(`${base}/${randomUUID()}/lift?organization_id=${school}`)
      .send({
        intent_id: 'intent-route-0003',
        reason: 'r',
        evidence_ref: 'e',
      })
      .expect(404);
  });

  it('[AC5] refuses malformed input, an oversized page and a mismatched key', async () => {
    const server = await make(true);
    for (const bad of [
      { ...body, subject_ref: 'someone' },
      { ...body, ground: '' },
      { ...body, authority: 'a'.repeat(201) },
      { ...body, expires_at: 'never' },
      { ...body, placed_by: randomUUID() },
    ])
      await request(server).post(`${base}/drafts`).send(bad).expect(400);
    await request(server).get(`${base}/drafts`).expect(400);
    await request(server)
      .get(`${base}?organization_id=${school}&limit=101`)
      .expect(400);
    await request(server)
      .post(`${base}/${randomUUID()}/lift?organization_id=${school}`)
      .send({ intent_id: 'intent-route-0004', reason: 'r' })
      .expect(400);
    for (const path of [
      `${base}/drafts`,
      `${base}/drafts/${randomUUID()}/publish?organization_id=${school}`,
      `${base}/${randomUUID()}/lift?organization_id=${school}`,
    ])
      await request(server)
        .post(path)
        .set('Idempotency-Key', 'another-key-value')
        .send(
          path.endsWith('drafts')
            ? body
            : path.includes('publish')
              ? { intent_id: 'intent-route-0005' }
              : {
                  intent_id: 'intent-route-0006',
                  reason: 'r',
                  evidence_ref: 'e',
                },
        )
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
      () => request(server).post(`${base}/${randomUUID()}/lift`),
      () => request(server).get(`${base}/drafts`),
      () => request(server).get(base),
    ]) {
      const res = await call().expect(404);
      expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
    }
    if (previous === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previous;
  });
});
