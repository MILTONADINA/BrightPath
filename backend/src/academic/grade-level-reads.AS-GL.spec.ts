/**
 * Feature 30 AS-GL2 and AS-GL3: the class grade-level list, the academic year
 * list and the grade-level list also admit a holder of the stored
 * BP-ACADEMIC-LEVEL-001 grant. Real controllers, RolesGuard, services and
 * grant readers; only the session and persistence are synthetic.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { AcademicController } from '../academic.controller';
import {
  OTHER_TENANT,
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
import { GradeLevelsService } from './grade-levels.service';

const HOLDER = '30000000-0000-4000-8000-000000000009';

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
  world.grant({
    principal_id: HOLDER,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
    ...overrides,
  });
const get = (path: string) => request(app.getHttpServer()).get(path);
const codes = (rows: unknown) => (rows as Row[]).map((row) => row.code).sort();

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [
      AcademicController,
      AcademicGradeLevelsController,
      ClassesGradeLevelsController,
    ],
    providers: [
      AcademicYearsService,
      GradeLevelsService,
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
});

describe('AS-GL2 and AS-GL3 the holder reads', () => {
  it('AS-GL2: only the held school levels on the class list', async () => {
    holding();
    const response = await get('/classes/grade-levels');
    expect(response.status).toBe(200);
    expect(codes(response.body)).toEqual(['G1']);
  });

  it('AS-GL3: only the held school levels on the academic list', async () => {
    holding();
    const response = await get('/academic/grade-levels');
    expect(response.status).toBe(200);
    expect(codes((response.body as Row).data)).toEqual(['G1']);
  });

  it('AS-GL3: organization_id narrows a holder of two schools', async () => {
    holding();
    holding({ organization_id: SIBLING });
    const response = await get(
      `/academic/grade-levels?organization_id=${SIBLING}`,
    );
    expect(codes((response.body as Row).data)).toEqual(['S1']);
  });

  it('AS-GL3: the acting school narrows both lists for a holder of two', async () => {
    holding();
    holding({ organization_id: SIBLING });
    const classList = await get('/classes/grade-levels').set(
      'x-school-id',
      SCHOOL,
    );
    const academicList = await get('/academic/grade-levels').set(
      'x-school-id',
      SCHOOL,
    );
    expect(codes(classList.body)).toEqual(['G1']);
    expect(codes((academicList.body as Row).data)).toEqual(['G1']);
  });

  it('AS-GL3: a school the holder does not hold is not found', async () => {
    holding();
    expect(
      (await get(`/academic/grade-levels?organization_id=${SIBLING}`)).status,
    ).toBe(404);
  });

  it('AS-GL3: the session tenant years, and no year write', async () => {
    holding();
    const response = await get('/academic/years');
    expect(
      ((response.body as Row).data as Row[]).map((row) => row.name),
    ).toEqual(['2027']);
    const write = await request(app.getHttpServer())
      .post('/academic/years')
      .send({ name: 'x', start_date: '2027-01-01', end_date: '2027-12-01' });
    expect(write.status).toBe(403);
    expect(world.rows('academic_years')).toHaveLength(2);
  });
});

describe.each([
  '/classes/grade-levels',
  '/academic/grade-levels',
  '/academic/years',
])('AS-GL2 and AS-GL3 refusals on GET %s', (path) => {
  it.each<[string, () => unknown]>([
    ['a person with no grant', () => undefined],
    ['a withdrawn grant', () => world.revoke(holding())],
    ["another tenant's grant", () => holding({ tenant_id: OTHER_TENANT })],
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
});
