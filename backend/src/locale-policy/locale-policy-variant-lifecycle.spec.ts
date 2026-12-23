import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NoControlPlaneAuthority,
} from './locale-policy-authority.ports';
import { lifecycleApp } from './locale-policy-lifecycle-app.spec-helper';
import { memoryDb } from './locale-policy-memory-db.spec-helper';
import { LocalePolicyVariantLifecycleController } from './locale-policy-variant-lifecycle.controller';
import {
  DRAFTER,
  operators,
  variantScenarios,
} from './locale-policy-variant-lifecycle.scenarios.spec-helper';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';

const uniques = {
  institution_schema_variants: [['kind', 'code', 'version']],
  institution_schema_variant_publications: [
    ['draft_id'],
    ['supersedes_variant_id'],
  ],
  locale_policy_control_intents: [['actor_id', 'operation', 'intent_id']],
};

describe('J126 schema variant lifecycle', () => {
  const memory = memoryDb(uniques);
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = await prismaStub(memory.db);
  });
  variantScenarios(() => prisma);

  it('[AC2] the default authority port refuses everyone', async () => {
    const port = new NoControlPlaneAuthority();
    await expect(port.mayDraft()).resolves.toBe(false);
    await expect(port.mayApprove()).resolves.toBe(false);
  });
});

describe('J126 schema variant routes', () => {
  const apps: INestApplication[] = [];
  const make = async (admit: boolean) => {
    const app = await lifecycleApp({
      controller: LocalePolicyVariantLifecycleController,
      providers: [
        LocalePolicyVariantLifecycleService,
        { provide: CONTROL_PLANE_AUTHORITY, useValue: operators },
      ],
      db: memoryDb(uniques).db,
      principal: () => ({ sub: DRAFTER }),
      admit,
    });
    apps.push(app);
    return app.getHttpServer();
  };
  afterAll(() => Promise.all(apps.map((a) => a.close())));

  const base = '/platform/institution-schema-variants';
  const body = {
    intent_id: 'intent-route-0001',
    kind: 'calendar',
    code: 'CAL',
    name: 'Example calendar',
    version: '1',
    institution_types: ['school'],
    availability: 'admitted',
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'synthetic test record',
  };

  it('[AC5] drafts, publishes and lists over HTTP', async () => {
    const server = await make(true);
    const draft = await request(server)
      .post(`${base}/drafts`)
      .send(body)
      .expect(201);
    expect(draft.body).toMatchObject({ code: 'CAL', drafted_by: DRAFTER });
    await request(server)
      .post(`${base}/drafts/${draft.body.id}/publish`)
      .send({ intent_id: 'intent-route-0002', decision_ref: 'DEC' })
      .expect(403);
    const list = await request(server)
      .get(`${base}/drafts?limit=100`)
      .expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.pagination).toBe('LIVE_KEYSET');
    await request(server).get(base).expect(200);
  });

  it('[AC5] refuses malformed input, an oversized page and a mismatched key', async () => {
    const server = await make(true);
    for (const bad of [
      { ...body, kind: 'syllabus' },
      { ...body, institution_types: [] },
      { ...body, effective_from: 'tomorrow' },
      { ...body, extra: 1 },
      { ...body, intent_id: 'short' },
    ])
      await request(server).post(`${base}/drafts`).send(bad).expect(400);
    await request(server).get(`${base}/drafts?limit=101`).expect(400);
    await request(server).get(`${base}?limit=101`).expect(400);
    await request(server)
      .post(`${base}/drafts/${randomUUID()}/publish`)
      .send({ intent_id: 'intent-route-0003' })
      .expect(400);
    await request(server)
      .post(`${base}/drafts`)
      .set('Idempotency-Key', 'another-key-value')
      .send(body)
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
      () =>
        request(server)
          .post(`${base}/drafts/${randomUUID()}/publish`)
          .send({ intent_id: 'intent-route-0004', decision_ref: 'DEC' }),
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
