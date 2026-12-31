/**
 * Feature 01 FR-024-AC-001 (journeys J052 to J054), over HTTP: the published
 * read names each learner and the class of the assessment, inside the caller's
 * school only. Real module, real school-capability admission from stored
 * grants; the stores are in memory and only the identity step is a stand-in.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  ADMIN,
  ADMIN_2,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  TENANT_A,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationModule } from './academic-publication.module';
import {
  ASSESSMENT,
  CLASS,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  seedSchool,
} from './academic-publication.spec-helper';
import { loadClassName } from './grade-awaiting-publication-names.helper';

const NOBODY = '2b000000-0000-4000-8000-0000000000cc';
const GONE = '66666666-6666-4666-8666-666666666663';
const NO_PROFILE = '66666666-6666-4666-8666-666666666664';
const PATH = '/academic-publication/grades/published';

const PEOPLE: [string, string, string[]][] = [
  [STAFF, SCHOOL_A, ['teacher']],
  [ADMIN, SCHOOL_A, ['school_administrator']],
  [ADMIN_2, SCHOOL_A2, ['school_administrator']],
  [NOBODY, SCHOOL_A, []],
];

function publishedGrade(learner: string) {
  const version = {
    id: randomUUID(),
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    assessment_id: ASSESSMENT,
    learner_id: learner,
    version: 1,
    state: 'PUBLISHED',
    value: null,
    max_value: 100,
    acted_at: new Date(),
  };
  return {
    version,
    projection: {
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      assessment_id: ASSESSMENT,
      learner_id: learner,
      state: 'PUBLISHED',
      current_version_id: version.id,
      projection_version: 1,
    },
  };
}

function learner(id: string, school: string, name: string, deleted = false) {
  return {
    id,
    tenant_id: TENANT_A,
    organization_id: school,
    deleted_at: deleted ? new Date() : null,
    admission_number: `ADM-${id.slice(-1)}`,
    profiles: { full_name: name },
  };
}

function seed() {
  const db = new FakeAcademicDb();
  seedSchool(db);
  for (const rows of Object.values(db.tables)) {
    for (const row of rows) {
      row.tenant_id = TENANT_A;
      if ('organization_id' in row) row.organization_id = SCHOOL_A;
    }
  }
  const grants = grantStoreFake();
  grants.profiles.rows.push({ id: NOBODY, tenant_id: TENANT_A });
  for (const [principal, school, roles] of PEOPLE) {
    grants.profiles.rows.find((p) => p.id === principal)!.organization_id =
      school;
    for (const role of roles) {
      seedGrant(grants, {
        principal_id: principal,
        organization_id: school,
        role,
      });
    }
  }
  Object.assign(db, {
    access_grants: grants.access_grants,
    access_grant_revocations: grants.access_grant_revocations,
    organizations: grants.organizations,
    profiles: grants.profiles,
  });
  const published = [LEARNER_A, LEARNER_B, GONE, NO_PROFILE].map(
    publishedGrade,
  );
  db.tables.grade_versions = published.map((p) => p.version);
  db.tables.grade_current_projections = published.map((p) => p.projection);
  db.tables.students = [
    learner(LEARNER_A, SCHOOL_A, 'Amina Otieno'),
    learner(LEARNER_B, SCHOOL_A2, 'Sibling School Learner'),
    learner(GONE, SCHOOL_A, 'Removed Learner', true),
    {
      ...learner(NO_PROFILE, SCHOOL_A, ''),
      profiles: null,
      first_name: 'Baraka',
      last_name: 'Mwangi',
    },
  ];
  db.tables.classes = [
    {
      id: randomUUID(),
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      name: 'Form 2',
      class_sections: [{ name: 'Form 2 East' }],
    },
  ];
  return db;
}

let app: INestApplication;

beforeEach(async () => {
  const db = seed();
  const moduleRef = await Test.createTestingModule({
    controllers: Reflect.getMetadata('controllers', AcademicPublicationModule),
    providers: [
      ...Reflect.getMetadata('providers', AcademicPublicationModule),
      { provide: PrismaService, useValue: db.asPrisma() },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        req.user = {
          sub: req.headers['x-test-principal'],
          tenant_id: TENANT_A,
          ...(req.headers['x-test-support']
            ? { impersonationSessionId: randomUUID() }
            : {}),
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
});
afterEach(() => app.close());

const read = (principal: string, support = false) => {
  const call = request(app.getHttpServer() as never)
    .get(PATH)
    .query({ assessment_id: ASSESSMENT })
    .set('x-test-principal', principal);
  if (support) call.set('x-test-support', '1');
  return call;
};

interface Row {
  learner_id: string;
  learner_name: string | null;
  class_name: string | null;
}

describe('BP-GRADE-PUBLISH-001 FR-024 published grades name the learner and class', () => {
  it('FR-024-AC-001 names learners of the caller school and no other', async () => {
    const body = (await read(ADMIN).expect(200)).body as { items: Row[] };
    const names = new Map(
      body.items.map((i) => [i.learner_id, i.learner_name]),
    );
    expect(names.get(LEARNER_A)).toBe('Amina Otieno');
    expect(names.get(LEARNER_B)).toBeNull();
    expect(names.get(GONE)).toBeNull();
    expect(names.get(NO_PROFILE)).toBe('Baraka Mwangi');
    expect(body.items.map((i) => i.class_name)).toEqual(
      Array(4).fill('Form 2 East'),
    );
  });

  it.each([
    ['no grant', NOBODY, false],
    ['a role without the duty', STAFF, false],
    ['a support session', ADMIN, true],
  ])('FR-024-AC-001 refuses %s', async (_name, principal, support) => {
    const res = await read(principal, support).expect(403);
    expect(JSON.stringify(res.body)).not.toContain('Amina');
  });

  it('FR-024-AC-001 gives a sibling-school administrator no row and no name', async () => {
    const res = await read(ADMIN_2);
    expect([403, 404]).toContain(res.status);
    expect(JSON.stringify(res.body)).not.toContain('Amina');
  });
});

// The store double ignores OR and relation filters, so the query itself is pinned.
it('FR-024-AC-001 the class name query is bound to the school and the assessment class', async () => {
  const findFirst = jest.fn().mockResolvedValue(null);
  const actor = { tenantId: TENANT_A, organizationId: SCHOOL_A };
  await loadClassName(
    { classes: { findFirst } } as never,
    actor as never,
    CLASS,
  );
  const [[{ where }]] = findFirst.mock.calls as [[{ where: object }]];
  expect(where).toEqual({
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    OR: [{ id: CLASS }, { class_sections: { some: { id: CLASS } } }],
  });
});
