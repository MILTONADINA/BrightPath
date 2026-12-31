import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { assertSchoolInstitutionModel } from '../academic-versions/academic-institution-model.helper';
import { schoolHasLevel } from '../academic-versions/academic-cohort-version.helper';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ClassesGradeLevelsController } from '../classes/classes-grade-levels.controller';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { ClassesService } from '../classes/classes.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionLevelController } from './institution-level.controller';
import { InstitutionLevelService } from './institution-level.service';

// Real controllers, guards, validation, services and grant readers. Only the
// session (SupabaseGuard) and persistence are synthetic; the holder has
// access_grants rows and no user_roles row.
const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
const SIBLING = 'a0000000-0000-4000-8000-000000000002';
const FOREIGN = 'a0000000-0000-4000-8000-000000000003';
const ACTOR = 'c0000000-0000-4000-8000-000000000001';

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
/** The founder's stored set-up grant: no role, one operation, not delegable. */
const levelGrant = (over: Partial<Grant> = {}): Grant =>
  grant({
    id: 'grant-named',
    role: null,
    delegable: false,
    operations: ['BP-ACADEMIC-LEVEL-001'],
    ...over,
  });

/** The school reader's role-or-named-grant clause, as the store applies it. */
function holds(where: Row, row: Grant): boolean {
  type Clause = { role?: unknown; operations?: { has: string } };
  const either = ((where.AND ?? []) as Array<{ OR?: Clause[] }>)
    .map((clause) => clause.OR)
    .find((clauses) => clauses?.some((c) => c.operations));
  if (!either) return true;
  return either.some((c) =>
    c.operations
      ? row.role === null &&
        row.delegable === false &&
        (row.operations as string[]).includes(c.operations.has)
      : oneOf(c.role, row.role),
  );
}

let grants: Grant[];
let revoked: string[];
let labels: Row[];
let impersonated: boolean;
let schools: Row[];
let gradeLevels: Row[];
let audits: Row[];

const orgs: Row[] = [
  [SCHOOL, TENANT],
  [SIBLING, TENANT],
  [FOREIGN, OTHER_TENANT],
].map(([id, tenant_id]) => ({
  id,
  tenant_id,
  type: 'school',
  is_active: true,
  archived_at: null,
}));

const oneOf = (filter: unknown, value: unknown) =>
  typeof filter === 'object' && filter !== null
    ? (filter as { in: unknown[] }).in.includes(value)
    : filter === undefined || filter === value;

function database() {
  const find = (rows: () => Row[]) =>
    jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows().find((row) => matches(row, where)) ?? null),
    );
  const db = {
    ...requestSnapshotReads({ tenantId: TENANT }),
    user_roles: {
      findMany: jest.fn(() => Promise.resolve(labels)),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    access_grants: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          grants.filter(
            (g) =>
              [
                'tenant_id',
                'organization_id',
                'principal_id',
                'scope_kind',
                'status',
              ].every((key) => oneOf(where[key], g[key])) &&
              oneOf(where.role, g.role) &&
              holds(where, g) &&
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
    profiles: {
      ...requestSnapshotReads({ tenantId: TENANT }).profiles,
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        archived_at: null,
      }),
    },
    organizations: {
      // The operational-school predicate is the reader's own test; here a
      // school is its id and tenant.
      findFirst: jest.fn(({ where }: { where: Row }) => {
        const wanted = ((where.AND ?? [where]) as Row[])[0];
        return Promise.resolve(
          orgs.find(
            (org) => org.tenant_id === wanted.tenant_id && org.id === wanted.id,
          ) ?? null,
        );
      }),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(orgs.filter((row) => matches(row, where))),
      ),
    },
    schools: {
      findFirst: find(() => schools),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(schools.filter((row) => matches(row, where))),
      ),
      updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
        const hit = schools.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hit.length });
      }),
    },
    grade_levels: {
      findFirst: find(() => gradeLevels),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = { id: `level-${gradeLevels.length + 1}`, ...data };
        gradeLevels.push({ is_active: true, ...row });
        return Promise.resolve(row);
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Row }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
    $transaction: <T>(fn: (tx: PrismaService) => Promise<T>): Promise<T> =>
      fn(asPrisma(db)),
  };
  return db;
}

describe('FR-096 / FR-097 school set-up doors on a school grant', () => {
  let app: INestApplication;
  const db = database();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [InstitutionLevelController, ClassesGradeLevelsController],
      providers: [
        InstitutionLevelService,
        ClassesService,
        ClassesGradeLevelsService,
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
    grants = [grant(), levelGrant()];
    revoked = [];
    labels = [];
    impersonated = false;
    schools = orgs.map((org, i) => ({
      id: `school-${i + 1}`,
      tenant_id: org.tenant_id,
      organization_id: org.id,
      level: null,
    }));
    gradeLevels = [];
    audits = [];
  });

  const setLevel = (organization_id: unknown, institution_level = 'primary') =>
    request(app.getHttpServer())
      .put('/organization/institution-level')
      .send({ organization_id, institution_level });
  const createLevel = (organization_id: unknown) =>
    request(app.getHttpServer()).post('/classes/grade-levels').send({
      organization_id,
      name: 'Grade 4',
      code: 'G4',
      level: 4,
      education_level: 'primary',
    });
  const levelOf = (organizationId: string) =>
    schools.find((s) => s.organization_id === organizationId)?.level;

  it('AS-SD1 the administrator sets the level; the calendar check passes', async () => {
    await expect(
      assertSchoolInstitutionModel(
        asPrisma(db),
        TENANT,
        SCHOOL,
        'ACADEMIC_CALENDAR_DRAFT',
      ),
    ).rejects.toMatchObject({
      code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
    });
    const response = await setLevel(SCHOOL);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      organization_id: SCHOOL,
      institution_level: 'primary',
    });
    expect(levelOf(SIBLING)).toBeNull();
    expect(levelOf(FOREIGN)).toBeNull();
    expect(audits).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: ACTOR,
        action: 'institution.level.set',
      }),
    ]);
    await expect(
      assertSchoolInstitutionModel(
        asPrisma(db),
        TENANT,
        SCHOOL,
        'ACADEMIC_CALENDAR_DRAFT',
      ),
    ).resolves.toBeUndefined();
  });

  it('AS-SD2 a holder of the named grant creates a grade level; the cohort check accepts it', async () => {
    const response = await createLevel(SCHOOL);
    expect(response.status).toBe(201);
    expect(gradeLevels).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        code: 'G4',
      }),
    ]);
    await expect(
      schoolHasLevel(asPrisma(db), TENANT, SCHOOL, 'G4', new Date()),
    ).resolves.toBe(true);
  });

  const refused: Array<[string, () => void, string, number]> = [
    [
      'a teacher grant',
      () => (grants = [grant({ role: 'teacher' })]),
      SCHOOL,
      403,
    ],
    ['no grant', () => (grants = []), SCHOOL, 403],
    [
      'an ended grant',
      () => {
        const ended = { effective_to: new Date('2026-02-01') };
        grants = [grant(ended), levelGrant(ended)];
      },
      SCHOOL,
      403,
    ],
    [
      'a scheduled grant',
      () => {
        const later = { effective_from: new Date('2999-01-01') };
        grants = [grant(later), levelGrant(later)];
      },
      SCHOOL,
      403,
    ],
    [
      'a revoked grant',
      () => (revoked = ['grant-1', 'grant-named']),
      SCHOOL,
      403,
    ],
    ['a sibling school', () => undefined, SIBLING, 404],
    ["another tenant's school", () => undefined, FOREIGN, 404],
    ['an impersonated session', () => (impersonated = true), SCHOOL, 403],
  ];
  it.each(refused)(
    'AS-SD3 refuses %s on both routes and writes nothing',
    async (_, arrange, school, createStatus) => {
      arrange();
      // The grade-level door answers not-found for a school outside the held ones.
      expect([403, 404]).toContain((await setLevel(school)).status);
      expect((await createLevel(school)).status).toBe(createStatus);
      expect(schools.every((s) => s.level === null)).toBe(true);
      expect(gradeLevels).toEqual([]);
      expect(audits).toEqual([]);
    },
  );

  it('AS-SD3 no school: the level route refuses; the grade level lands at the one held school', async () => {
    expect((await setLevel(undefined)).status).toBe(400);
    expect((await createLevel(undefined)).status).toBe(201);
    expect(gradeLevels).toEqual([
      expect.objectContaining({ organization_id: SCHOOL }),
    ]);
  });

  it('AS-SD3 a role label alone does not set the level', async () => {
    grants = [];
    labels = [{ role: 'admin', tenant_id: TENANT, organization_id: SCHOOL }];
    expect((await setLevel(SCHOOL)).status).toBe(403);
    expect(levelOf(SCHOOL)).toBeNull();
  });

  it('AS-SD4 the same level replays; a different one is a conflict', async () => {
    expect((await setLevel(SCHOOL)).status).toBe(200);
    expect((await setLevel(SCHOOL)).status).toBe(200);
    const changed = await setLevel(SCHOOL, 'secondary');
    expect(changed.status).toBe(409);
    expect(changed.body).toMatchObject({
      error: { code: 'RESOURCE.ALREADY_EXISTS' },
    });
    expect(levelOf(SCHOOL)).toBe('primary');
    expect(audits).toHaveLength(1);
  });

  it('AS-SD4 refuses a level outside the closed list', async () => {
    expect((await setLevel(SCHOOL, 'k12')).status).toBe(400);
    expect(levelOf(SCHOOL)).toBeNull();
  });

  it('FR-097 the administrator role grant alone creates no grade level', async () => {
    grants = [grant()];
    expect((await createLevel(SCHOOL)).status).toBe(403);
    expect(gradeLevels).toEqual([]);
  });

  it('FR-097 a role label creates no grade level and no other grade route opens', async () => {
    const other = await request(app.getHttpServer()).delete(
      `/classes/grade-levels/${SCHOOL}`,
    );
    expect(other.status).toBe(403);
    grants = [];
    labels = [{ role: 'admin', tenant_id: TENANT, organization_id: SCHOOL }];
    expect((await createLevel(SCHOOL)).status).toBe(403);
    labels = [{ role: 'teacher', tenant_id: TENANT, organization_id: SCHOOL }];
    expect((await createLevel(SCHOOL)).status).toBe(403);
  });
});
