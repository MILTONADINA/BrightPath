/**
 * Feature 30 AS-GL2 and AS-GL3: the class grade-level list and the academic
 * year list also admit a stored BP-ACADEMIC-LEVEL-001 grant. Real controllers,
 * RolesGuard, services and grant readers; only the session and persistence are
 * synthetic. No user_roles row exists.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicController } from '../academic.controller';
import {
  SCHOOL,
  SIBLING,
  TENANT,
  grantWorld,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ClassesGradeLevelsController } from '../classes/classes-grade-levels.controller';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { ClassesService } from '../classes/classes.service';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicYearsService } from './academic-years.service';

const HOLDER = '30000000-0000-4000-8000-000000000009';
const OTHER_TENANT = '90000000-0000-4000-8000-000000000001';
const LEVEL_ID = 'BP-ACADEMIC-LEVEL-001';

let world: GrantWorld = grantWorld();
let actor: Row;
let app: INestApplication;
const prisma = new Proxy({} as Record<string | symbol, unknown>, {
  get: (_, key) => (world.db as Record<string | symbol, unknown>)[key],
});
const session = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      tenant_id: TENANT,
      ...actor,
    };
    return true;
  },
};

const level = (code: string, organization_id: string, tenant_id = TENANT) => ({
  id: randomUUID(),
  tenant_id,
  organization_id,
  code,
  name: code,
  level: 1,
});
const year = (name: string, tenant_id: string) => ({
  id: randomUUID(),
  tenant_id,
  name,
  start_date: new Date('2027-01-01'),
  created_at: new Date('2026-12-01'),
});

const holding = (overrides: Row = {}) =>
  world.named(LEVEL_ID, { principal_id: HOLDER, ...overrides });
const get = (path: string) => request(app.getHttpServer()).get(path);
const codes = (body: unknown) => (body as Row[]).map((row) => row.code);
const names = (body: { data: Row[] }) => body.data.map((row) => row.name);

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [AcademicController, ClassesGradeLevelsController],
    providers: [
      AcademicYearsService,
      ClassesService,
      ClassesGradeLevelsService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker((token) => (typeof token === 'function' ? {} : undefined))
    .overrideGuard(SupabaseGuard)
    .useValue(session)
    .compile();
  app = module.createNestApplication({ logger: false });
  await app.init();
});
afterAll(async () => app.close());
beforeEach(() => {
  actor = { sub: HOLDER, sessionId: 'holder' };
  world = grantWorld({
    grade_levels: [
      level('G1', SCHOOL),
      level('S1', SIBLING),
      level('X1', SCHOOL, OTHER_TENANT),
    ],
    academic_years: [year('2027', TENANT), year('other', OTHER_TENANT)],
  });
  world.rows('profiles').push({
    id: HOLDER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  // Staff membership (FR-083) is a role grant; it opens no label door.
  world.grant({
    principal_id: HOLDER,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
});

describe('AS-GL2 GET /classes/grade-levels on the stored grant', () => {
  it('answers only the granted school levels', async () => {
    holding();
    const response = await get('/classes/grade-levels');
    expect(response.status).toBe(200);
    expect(codes(response.body)).toEqual(['G1']);
  });
});

describe('AS-GL3 GET /academic/years on the stored grant', () => {
  it('answers the session tenant years', async () => {
    holding();
    const response = await get('/academic/years');
    expect(response.status).toBe(200);
    expect(names(response.body as { data: Row[] })).toEqual(['2027']);
  });

  it('admits no year write', async () => {
    holding();
    const response = await request(app.getHttpServer())
      .post('/academic/years')
      .send({ name: 'x', start_date: '2027-01-01', end_date: '2027-12-01' });
    expect(response.status).toBe(403);
    expect(world.rows('academic_years')).toHaveLength(2);
  });
});

describe.each(['/classes/grade-levels', '/academic/years'])(
  'AS-GL2 and AS-GL3 refusals on GET %s',
  (path) => {
    it.each<[string, () => unknown]>([
      ['a person with no grant', () => undefined],
      ['a withdrawn grant', () => world.revoke(holding())],
      [
        "another tenant's grant",
        () => holding({ tenant_id: OTHER_TENANT }),
      ],
      [
        'a support session',
        () => {
          holding();
          actor = { ...actor, actorSub: randomUUID() };
        },
      ],
    ])('refuses %s', async (_, arrange) => {
      arrange();
      expect((await get(path)).status).toBe(403);
    });
  },
);
