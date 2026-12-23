import 'reflect-metadata';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../guards/release-admission.guard';
import { GovernedFakeDb } from '../security-content/governed-fake-db.spec-helper';
import {
  PLATFORM_OPERATORS,
  type PlatformOperatorPort,
} from '../security-content/governed-record.helper';
import { BrightPathValidationPipe } from '../validation/brightpath-validation.pipe';
import { SecurityProfileLifecycleModule } from './security-profile-lifecycle.module';

const BASE = '/platform/security-profiles';
const DRAFTER = '50000000-0000-4000-8000-000000000001';
const APPROVER = '50000000-0000-4000-8000-000000000002';
const INTENT = '50000000-0000-4000-8000-00000000000a';
const body = {
  intent_id: INTENT,
  reason: 'rotation',
  profile_id: 'custody.test',
  parameters: {
    entries: { 'bff.session.idle_seconds': { min: 1, max: 2 } },
    required_provider_features: [],
  },
  evidence_max_age_seconds: 60,
};

describe('feature 33 FR-031security profile routes', () => {
  let app: INestApplication;
  let db: GovernedFakeDb;
  let user = DRAFTER;

  const start = async (operators?: PlatformOperatorPort) => {
    db = new GovernedFakeDb();
    const builder = Test.createTestingModule({
      imports: [SecurityProfileLifecycleModule],
      providers: [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }],
    })
      .overrideProvider(PrismaService)
      .useValue(db.client)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: user,
          };
          return true;
        },
      });
    if (operators) {
      builder.overrideProvider(PLATFORM_OPERATORS).useValue(operators);
    }
    const module = await builder.compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    user = DRAFTER;
  };
  const named: PlatformOperatorPort = {
    mayDraft: (_f, person) => Promise.resolve(person === DRAFTER),
    mayApprove: (_f, person) => Promise.resolve(person === APPROVER),
  };
  const http = () => request(app.getHttpServer());

  afterEach(async () => {
    await app.close();
  });

  it('refuses every operation with the default port of the module', async () => {
    await start();
    const refused = await http().post(`${BASE}/drafts`).send(body).expect(403);
    expect((refused.body as { error: object }).error).toMatchObject({
      code: 'SECURITY.VERSION.OPERATOR_REQUIRED',
    });
    await http().get(`${BASE}/versions?profile_id=custody.test`).expect(403);
    expect(db.calls).toEqual([]);
  });

  it('drafts, is approved by another operator and lists the version', async () => {
    await start(named);
    const draft = await http().post(`${BASE}/drafts`).send(body).expect(201);
    expect((draft.body as { parameters: object }).parameters).toEqual(
      body.parameters,
    );
    const url = `${BASE}/drafts/${(draft.body as { id: string }).id}/publish`;
    const publication = { intent_id: INTENT, reason: 'approved' };
    await http().post(url).send(publication).expect(403);
    user = APPROVER;
    await http().post(url).send(publication).expect(201);
    await http().post(url).send(publication).expect(201);
    for (const list of ['drafts', 'versions']) {
      const page = await http()
        .get(`${BASE}/${list}?profile_id=custody.test`)
        .expect(200);
      expect((page.body as { data: unknown[] }).data).toHaveLength(1);
    }
    const current = await http().get(`${BASE}/in-force`).expect(200);
    expect(current.body).toEqual({ available: false, profile: null });
  });

  it.each([
    { ...body, profile_id: 'has space' },
    { ...body, parameters: 'x' },
    { ...body, evidence_max_age_seconds: 0 },
    { ...body, intent_id: 'once' },
    { ...body, reason: ' ' },
    { ...body, approved_by: APPROVER },
    {
      ...body,
      parameters: {
        entries: {},
        required_provider_features: ['x'.repeat(65)],
      },
    },
    {
      ...body,
      parameters: {
        entries: {
          'auth.login.identifier_limit': {
            allowed: Array.from({ length: 33 }, (_, i) => i),
          },
        },
        required_provider_features: [],
      },
    },
  ])('refuses malformed draft %#', async (malformed) => {
    await start(named);
    await http().post(`${BASE}/drafts`).send(malformed).expect(400);
    expect(db.calls).toEqual([]);
  });

  it.each([
    `${BASE}/drafts`,
    `${BASE}/versions?profile_id=a&limit=101`,
    `${BASE}/versions?profile_id=a&cursor=1`,
  ])('refuses the query %s', async (url) => {
    await start(named);
    await http().get(url).expect(400);
  });

  it('refuses every route in a release runtime', async () => {
    await start(named);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      for (const call of [
        () => http().post(`${BASE}/drafts`).send(body),
        () => http().post(`${BASE}/drafts/${INTENT}/publish`).send({}),
        () => http().get(`${BASE}/drafts`),
        () => http().get(`${BASE}/versions`),
        () => http().get(`${BASE}/in-force`),
      ]) {
        expect((await call()).status).toBe(503);
      }
      expect(db.calls).toEqual([]);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
