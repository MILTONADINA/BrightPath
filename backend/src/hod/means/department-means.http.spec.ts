import { randomUUID } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  meanScorePostgres,
  type MeanScorePostgres,
} from '../../grades/mean-score-report.pglite.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { DepartmentMeansController } from './department-means.controller';
import { DepartmentMeansService } from './department-means.service';

/** Feature 01 FR-026 (J066): real route, real guards after sign-in, real SQL. */
const tenant = randomUUID();
const otherTenant = randomUUID();
const school = randomUUID();
const otherSchool = randomUUID();
const head = { user: randomUUID(), staff: randomUUID() };
const label = randomUUID();
const department = randomUUID();
const elsewhere = randomUUID();

interface Session {
  sub: string;
  tenant?: string;
  school?: string | null;
  proven?: boolean;
  support?: boolean;
}
let session: Session;
let pg: MeanScorePostgres;
let app: INestApplication;

const staffRows = [
  {
    id: head.staff,
    tenant_id: tenant,
    organization_id: school,
    user_id: head.user,
    deleted_at: null as Date | null,
    employment_status: 'permanent',
  },
];
const departments = [
  { id: department, name: 'Sciences', organization_id: school },
  { id: elsewhere, name: 'Other school', organization_id: otherSchool },
].map((row) => ({
  ...row,
  tenant_id: tenant,
  head_of_department_id: head.staff as string | null,
  is_active: true,
}));

type Where = Record<string, unknown>;
const matches = (row: Where, where: Where): boolean =>
  Object.entries(where).every(([key, want]) => {
    if (want && typeof want === 'object') {
      const rule = want as { gt?: string; notIn?: string[] };
      if (rule.gt) return String(row[key]) > rule.gt;
      return !rule.notIn!.includes(String(row[key]));
    }
    return row[key] === want;
  });
const prisma = {
  staff: {
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(staffRows.find((row) => matches(row, where)) ?? null),
  },
  departments: {
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(departments.find((row) => matches(row, where)) ?? null),
    findMany: ({ where, take }: { where: Where; take: number }) =>
      Promise.resolve(
        departments
          .filter((row) => matches(row, where))
          .slice(0, take)
          .map(({ id, name }) => ({ id, name })),
      ),
  },
  $queryRaw: (sql: { text: string; values: unknown[] }) =>
    pg.query(sql.text, sql.values),
};

const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = {
      sub: session.sub,
      tenant_id: session.tenant ?? tenant,
      ...(session.support ? { actorSub: randomUUID() } : {}),
    };
    attachSnapshot(req, {
      kind: 'request',
      subjectId: session.sub,
      principalTenantId: session.tenant ?? tenant,
      leafSchoolId: session.school === undefined ? school : session.school,
      mfa: { sessionProven: session.proven !== false },
    } as never);
    return true;
  },
};

async function subjectAndClass(departmentId: string) {
  const subject = randomUUID();
  const klass = randomUUID();
  await pg.query(
    'INSERT INTO public.subjects (id, tenant_id, name, department_id) VALUES ($1,$2,$3,$4)',
    [subject, tenant, 'Physics', departmentId],
  );
  await pg.query(
    'INSERT INTO public.classes (id, tenant_id, organization_id, name) VALUES ($1,$2,$3,$4)',
    [klass, tenant, school, 'Form 1'],
  );
  return { subject, klass };
}

async function marks(
  departmentId: string,
  values: string[],
  over: { state?: string; max?: string } = {},
) {
  const { subject, klass } = await subjectAndClass(departmentId);
  const assessment = randomUUID();
  await pg.query(
    `INSERT INTO public.assessment_definitions
       (id, tenant_id, organization_id, subject_id, component_key, cohort_id)
     VALUES ($1,$2,$3,$4,'cat',$5)`,
    [assessment, tenant, school, subject, klass],
  );
  for (const [index, value] of values.entries()) {
    const version = randomUUID();
    const learner = randomUUID();
    const state = over.state ?? 'PUBLISHED';
    await pg.query(
      `INSERT INTO public.grade_versions (id, tenant_id, organization_id,
         assessment_id, learner_id, state, value, max_value)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        version,
        tenant,
        school,
        assessment,
        learner,
        state,
        value,
        index === 0 && over.max ? over.max : '100',
      ],
    );
    await pg.query(
      `INSERT INTO public.grade_current_projections (tenant_id,
         organization_id, assessment_id, learner_id, state, current_version_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [tenant, school, assessment, learner, state, version],
    );
  }
  return subject;
}

const read = (path = `/${department}/mean-scores`) =>
  request(app.getHttpServer()).get(`/hod/headed-departments${path}`);
const FIVE = ['50', '60', '70', '80', '90'];

describe('FR-026 department means for the live head', () => {
  let shown: string;
  let mixed: string;

  beforeAll(async () => {
    pg = meanScorePostgres();
    await pg.ready();
    await pg.query('ALTER TABLE public.subjects ADD COLUMN department_id uuid');
    await pg.query(
      'ALTER TABLE public.assessment_definitions ADD COLUMN cohort_id uuid',
    );
    await pg.query(
      'ALTER TABLE public.assessments ADD COLUMN class_section_id uuid',
    );
    await pg.query(
      'CREATE TABLE public.classes (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, name text)',
    );
    shown = await marks(department, FIVE);
    mixed = await marks(department, FIVE, { max: '120' });
    await marks(department, FIVE.slice(1));
    await marks(department, FIVE, { state: 'WITHDRAWN' });
    await marks(randomUUID(), FIVE);
    const module = await Test.createTestingModule({
      controllers: [DepartmentMeansController],
      providers: [
        DepartmentMeansService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  }, 60_000);

  afterAll(async () => {
    await app.close();
    await pg.close();
  });

  beforeEach(() => {
    session = { sub: head.user };
    departments[0].head_of_department_id = head.staff;
    staffRows[0].employment_status = 'permanent';
  });

  it('lists only the departments headed at the acting school', async () => {
    const response = await read('').expect(200);
    expect(response.body.items).toEqual([{ id: department, name: 'Sciences' }]);
  });

  it('shows groups of five or more published learners and no others', async () => {
    const response = await read().expect(200);
    const rows = response.body.items as Record<string, unknown>[];
    expect(rows.map((row) => row.subject_id).sort()).toEqual(
      [shown, mixed].sort(),
    );
    expect(rows.find((row) => row.subject_id === shown)).toMatchObject({
      class_name: 'Form 1',
      learner_count: 5,
      mean_score: '70.00',
      mean_status: 'CALCULATED',
    });
    expect(rows.find((row) => row.subject_id === mixed)).toMatchObject({
      mean_score: null,
      mean_status: 'MIXED_MAXIMUM',
    });
  });

  it('pages by subject and class', async () => {
    const first = await read(`/${department}/mean-scores?limit=1`).expect(200);
    const next = first.body.next_cursor as string;
    const second = await read(
      `/${department}/mean-scores?limit=1&cursor=${next}`,
    ).expect(200);
    expect(second.body.items[0].subject_id).not.toBe(
      first.body.items[0].subject_id,
    );
    expect(second.body.next_cursor).toBeNull();
    await read(`/${department}/mean-scores?limit=101`).expect(400);
  });

  it.each<[string, Session, number]>([
    ['a role label without the headship', { sub: label }, 404],
    ['another school', { sub: head.user, school: otherSchool }, 404],
    ['another tenant', { sub: head.user, tenant: otherTenant }, 404],
    ['a support session', { sub: head.user, support: true }, 403],
    ['no second factor', { sub: head.user, proven: false }, 403],
    ['no school', { sub: head.user, school: null }, 403],
  ])('refuses %s', async (_name, who, status) => {
    session = who;
    await read().expect(status);
  });

  it('stops at once when the headship or the employment ends', async () => {
    departments[0].head_of_department_id = randomUUID();
    await read().expect(404);
    departments[0].head_of_department_id = head.staff;
    staffRows[0].employment_status = 'terminated';
    await read().expect(404);
  });
});
