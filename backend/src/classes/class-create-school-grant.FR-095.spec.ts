import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { readLearnerBatchOptions } from '../enrollments/learner-batch/learner-batch-options-helper';
import { PrismaService } from '../prisma/prisma.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';

// Real controller, RolesGuard, validation, service and grant readers. Only the
// session (SupabaseGuard) and persistence are synthetic.
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
const SIBLING = 'a0000000-0000-4000-8000-000000000002';
const MISSING = 'a0000000-0000-4000-8000-000000000099';
const ACTOR = 'c0000000-0000-4000-8000-000000000001';
const YEAR = 'd0000000-0000-4000-8000-000000000001';
const GRADE = 'd0000000-0000-4000-8000-000000000002';

type Grant = Row & { effective_from: Date; effective_to: Date | null };
const grant = (over: Partial<Grant> = {}): Grant => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  principal_id: ACTOR,
  scope_kind: 'SCHOOL',
  role: 'school_administrator',
  status: 'ACTIVE',
  purposes: [],
  operations: [],
  delegable: true,
  mfa_condition: 'NONE',
  effective_from: new Date('2026-01-01'),
  effective_to: null,
  ...over,
});

let grants: Grant[];
let revoked: string[];
let labels: Row[];
let impersonated: boolean;
let classes: Row[];
let sections: Row[];

const orgs: Row[] = [SCHOOL, SIBLING].map((id) => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
}));
const oneOf = (filter: unknown, value: unknown) =>
  typeof filter === 'object' && filter !== null
    ? (filter as { in: unknown[] }).in.includes(value)
    : filter === undefined || filter === value;

function database() {
  const reads = requestSnapshotReads({ tenantId: TENANT });
  const found = (rows: Row[]) =>
    jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
    );
  const db = {
    ...reads,
    user_roles: {
      findMany: jest.fn(() => Promise.resolve(labels)),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    access_grants: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          grants.filter(
            (g) =>
              ['tenant_id', 'principal_id', 'scope_kind', 'status'].every(
                (key) => oneOf(where[key], g[key]),
              ) &&
              oneOf(where.role, g.role) &&
              g.effective_from <= new Date() &&
              (g.effective_to === null || g.effective_to > new Date()),
          ),
        ),
      ),
    },
    access_grant_revocations: {
      findMany: jest.fn(() =>
        Promise.resolve(revoked.map((grant_id) => ({ grant_id }))),
      ),
    },
    organizations: {
      findFirst: found(orgs),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(orgs.filter((row) => matches(row, where))),
      ),
    },
    academic_years: {
      findFirst: found([{ id: YEAR, tenant_id: TENANT }]),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          [
            {
              id: YEAR,
              tenant_id: TENANT,
              name: '2027',
              start_date: new Date('2027-01-01'),
              end_date: new Date('2027-12-01'),
              is_current: true,
              classes,
            },
          ].filter((row) => matches(row, where)),
        ),
      ),
    },
    grade_levels: {
      findFirst: found([
        { id: GRADE, tenant_id: TENANT, organization_id: null },
      ]),
    },
    classes: {
      create: jest.fn(({ data }: { data: Row }) => {
        const row = { id: `class-${classes.length + 1}`, ...data };
        classes.push(row);
        return Promise.resolve(row);
      }),
    },
    class_sections: {
      create: jest.fn(({ data }: { data: Row }) => {
        // is_active takes its schema default.
        const row = {
          id: `section-${sections.length + 1}`,
          is_active: true,
          ...data,
        };
        sections.push(row);
        return Promise.resolve(row);
      }),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          sections
            .map((s) => ({
              ...s,
              classes: classes.find((c) => c.id === s.class_id),
            }))
            .filter((row) => matches(row, where)),
        ),
      ),
    },
    $transaction: <T>(fn: (tx: PrismaService) => Promise<T>): Promise<T> =>
      fn(asPrisma(db)),
  };
  return db;
}

describe('FR-095 POST /classes on a school grant', () => {
  let app: INestApplication;
  const db = database();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ClassesController],
      providers: [
        ClassesService,
        { provide: ClassesGradeLevelsService, useValue: {} },
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: ACTOR,
            tenant_id: TENANT,
            sessionId: 'synthetic-session',
            ...(impersonated ? { impersonationSessionId: 'support-1' } : {}),
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());

  beforeEach(() => {
    grants = [grant()];
    revoked = [];
    labels = [];
    impersonated = false;
    classes = [];
    sections = [];
  });

  const create = (organization_id: string | undefined, query = '') =>
    request(app.getHttpServer())
      .post(`/classes${query}`)
      .set('Idempotency-Key', 'k')
      .send({
        intent_id: 'e0000000-0000-4000-8000-000000000001',
        name: 'Grade 4 East',
        organization_id,
        academic_year_id: YEAR,
        grade_level_id: GRADE,
      });

  it('AS-CC1 admits a grant-only administrator; the learner batch offers the section', async () => {
    const response = await create(SCHOOL);
    expect(response.status).toBe(201);
    expect(classes).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      }),
    ]);
    const options = await readLearnerBatchOptions(
      asPrisma(db),
      { tenantId: TENANT, actorId: ACTOR },
      { organization_id: SCHOOL },
    );
    expect(options.class_sections.map((s) => s.id)).toEqual(['section-1']);
  });

  it('AS-CC1 admits the grant when the person also holds a teacher label', async () => {
    labels = [{ role: 'teacher', tenant_id: TENANT, organization_id: SCHOOL }];
    expect((await create(SCHOOL)).status).toBe(201);
  });

  const refused: Array<[string, () => void, string | undefined, string]> = [
    [
      'a teacher grant',
      () => (grants = [grant({ role: 'teacher' })]),
      SCHOOL,
      '',
    ],
    ['no grant', () => (grants = []), SCHOOL, ''],
    [
      'an ended grant',
      () => (grants = [grant({ effective_to: new Date('2026-02-01') })]),
      SCHOOL,
      '',
    ],
    [
      'a scheduled grant',
      () => (grants = [grant({ effective_from: new Date('2999-01-01') })]),
      SCHOOL,
      '',
    ],
    ['a revoked grant', () => (revoked = ['grant-1']), SCHOOL, ''],
    ['a sibling school', () => undefined, SIBLING, ''],
    ['an unknown school', () => undefined, MISSING, ''],
    ['no school', () => undefined, undefined, ''],
    ['a malformed school', () => undefined, 'school-a', ''],
    [
      'a second school in the query',
      () => undefined,
      SCHOOL,
      `?organization_id=${SIBLING}`,
    ],
    ['an impersonated session', () => (impersonated = true), SCHOOL, ''],
  ];
  it.each(refused)(
    'AS-CC2 refuses %s and writes nothing',
    async (_, arrange, school, query) => {
      arrange();
      const response = await create(school, query);
      expect(response.status).toBe(403);
      expect(classes).toEqual([]);
      expect(sections).toEqual([]);
    },
  );

  it('AS-CC2 no other classes route admits by the grant', async () => {
    const response = await request(app.getHttpServer()).delete(
      `/classes/${MISSING}`,
    );
    expect(response.status).toBe(403);
  });

  it('AS-CC3 keeps the label answers', async () => {
    grants = [];
    labels = [{ role: 'admin', tenant_id: TENANT, organization_id: SCHOOL }];
    expect((await create(SCHOOL)).status).toBe(201);
    labels = [{ role: 'teacher', tenant_id: TENANT, organization_id: SCHOOL }];
    expect((await create(SCHOOL)).status).toBe(403);
  });
});
