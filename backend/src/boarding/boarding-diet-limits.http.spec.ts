import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { BoardingDietLimitsController } from './boarding-diet-limits.controller';
import {
  dietDb,
  type DietDb,
  LEARNER,
  MOTHER,
  STAFF,
  TENANT,
} from './boarding-diet-limits.spec-helper';

// Feature 06 FR-014 over HTTP: the real controller, DTOs and validation pipe.

const INTENT = '60000000-0000-4000-8000-000000000001';
const BASE = '/boarding/diet-limits';

let db: DietDb;
let app: INestApplication<App>;
let actor = MOTHER;

const session: CanActivate = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: unknown }>().user = {
      tenant_id: TENANT,
      sub: actor,
      role: 'admin',
    };
    return true;
  },
};

beforeEach(async () => {
  db = dietDb();
  actor = MOTHER;
  const moduleRef = await Test.createTestingModule({
    controllers: [BoardingDietLimitsController],
    providers: [{ provide: PrismaService, useValue: db.prisma }],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(session)
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterEach(async () => {
  await app.close();
});

const body = (overrides: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  learner_id: LEARNER,
  diet_limit: '  No \t pork ',
  ...overrides,
});

describe('FR-014 diet limits over HTTP', () => {
  it('declares one line, lists it and withdraws it', async () => {
    const server = app.getHttpServer();
    const made = await request(server).post(BASE).send(body()).expect(201);
    expect(made.body).toMatchObject({ diet_limit: 'No pork' });

    const listed = await request(server)
      .get(BASE)
      .query({ learner_id: LEARNER, limit: 100 })
      .expect(200);
    expect(listed.body.items).toHaveLength(1);
    expect(listed.body.pagination).toBe('LIVE_KEYSET');

    const gone = await request(server)
      .post(`${BASE}/${db.limits[0].id as string}/withdraw`)
      .send({ intent_id: INTENT })
      .expect(201);
    expect(gone.body.withdrawn_at).toEqual(expect.any(String));
  });

  it.each([
    ['blank text', { diet_limit: '   ' }],
    ['over 100 characters', { diet_limit: 'x'.repeat(101) }],
    ['a control character', { diet_limit: 'No\u0000pork' }],
    ['a number for text', { diet_limit: 7 }],
    ['a malformed learner id', { learner_id: 'x' }],
    ['a missing intent id', { intent_id: undefined }],
    ['a caller-chosen school', { organization_id: LEARNER }],
  ])('refuses %s before any write', async (_what, overrides) => {
    await request(app.getHttpServer())
      .post(BASE)
      .send(body(overrides))
      .expect(400);
    expect(db.limits).toEqual([]);
  });

  it('refuses a withdrawal without an intent id', async () => {
    const server = app.getHttpServer();
    await request(server).post(BASE).send(body()).expect(201);
    await request(server)
      .post(`${BASE}/${db.limits[0].id as string}/withdraw`)
      .expect(400);
    expect(db.limits[0].withdrawn_at).toBeNull();
  });

  it('refuses a page larger than 100', async () => {
    await request(app.getHttpServer())
      .get(BASE)
      .query({ learner_id: LEARNER, limit: 101 })
      .expect(400);
  });

  it('gives an administrator who is not a guardian nothing', async () => {
    actor = STAFF;
    const refused = await request(app.getHttpServer())
      .post(BASE)
      .send(body())
      .expect(404);
    expect(refused.body.error.message).toBe('Learner not found');
    expect(db.limits).toEqual([]);
  });
});
