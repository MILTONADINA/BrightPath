/**
 * Feature 03 FR-018, FR-020, FR-022 (LR-AC-8, LR-AC-9) and feature 62 SR-009,
 * SR-011, SR-013 (SR-AC9, SR-AC11, SR-AC13); feature 63 FR-021. Replaced: the
 * database and authentication. The controller, DTO pipe, service, drafting
 * sources, approver reader and acting-school resolution are the real ones.
 */
import {
  type ExecutionContext,
  type INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import {
  ActingSchoolActivityGrants,
  ActingSchoolDepartmentGrants,
  actingSchoolDrafters,
} from '../../auth/role-grants/acting-school-drafting.sources';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../../release-authority/release-authority-profile-read.service';
import { UxJourneysModule } from '../../ux-journeys/ux-journeys.module';
import { DepartmentMembershipModule } from './department-membership.module';

jest.setTimeout(300_000);

type Row = Record<string, unknown>;
const id = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    const entries = Object.entries(condition as Row);
    const operators = [
      'in',
      'gt',
      'lte',
      'has',
      'hasSome',
      'isEmpty',
      'equals',
      'contains',
      'mode',
    ];
    if (!entries.every(([name]) => operators.includes(name)))
      return matches(value as Row, condition as Row);
    return entries.every(([name, bound]) => {
      if (name === 'in') return (bound as unknown[]).includes(value);
      const list = (value ?? []) as unknown[];
      if (name === 'gt')
        return value !== null && (value as Date) > (bound as Date);
      if (name === 'lte')
        return value !== null && (value as Date) <= (bound as Date);
      if (name === 'has') return list.includes(bound);
      if (name === 'hasSome')
        return (bound as unknown[]).some((item) => list.includes(item));
      if (name === 'isEmpty') return (list.length === 0) === bound;
      if (name === 'equals')
        return JSON.stringify(value) === JSON.stringify(bound);
      if (name === 'contains')
        return String(value)
          .toLowerCase()
          .includes(String(bound).toLowerCase());
      return bound === 'insensitive';
    });
  });

/** Honours every predicate, the id order and the page size it is given. */
const listed = (rows: Row[]) => {
  const read = ({ where, take }: { where?: Row; take?: number } = {}) =>
    rows
      .filter((row) => matches(row, where))
      .sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))
      .slice(0, take);
  return {
    findMany: (args?: { where?: Row; take?: number }) =>
      Promise.resolve(read(args)),
    findFirst: (args?: { where?: Row }) =>
      Promise.resolve(read(args)[0] ?? null),
  };
};

const learner = (n: number, first: string, over: Row = {}): Row => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  deleted_at: null,
  first_name: first,
  last_name: 'Learner',
  admission_number: `A${n}`,
  ...over,
});

/** 101 learners at the school, then one more the first page cannot hold. */
const LEARNERS = [
  ...Array.from({ length: 101 }, (_, n) => learner(n + 1, `Pupil${n + 1}`)),
  learner(500, 'Zawadi'),
  learner(600, 'Zawadi', { organization_id: SIBLING }),
  learner(601, 'Zawadi', { tenant_id: FOREIGN }),
  learner(602, 'Zawadi', { deleted_at: new Date('2025-01-01') }),
];

const STAFF = [SCHOOL, SIBLING].map((organization_id, n) => ({
  id: id(700 + n),
  tenant_id: TENANT,
  organization_id,
  deleted_at: null,
  designation: 'Teacher',
  users: { first_name: 'Amani', last_name: 'Otieno' },
}));

function database(grants: Row[], actingAt: string[]) {
  const seeded = world();
  for (const grant of grants)
    seeded.seed({ role: null, principal_id: PERSON, ...grant });
  // Membership is a live staff role grant at the school.
  for (const organization_id of actingAt)
    seeded.seed({
      role: 'teacher',
      principal_id: PERSON,
      organization_id,
      operations: [],
    });
  const rows = seeded.db.user_roles.rows;
  rows.splice(
    0,
    rows.length,
    ...actingAt.map((organization_id) => ({
      id: `role-${organization_id}`,
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id,
      role: 'teacher',
    })),
  );
  const none = {
    findMany: () => Promise.resolve([]),
    findFirst: () => Promise.resolve(null),
    findUnique: () => Promise.resolve(null),
  };
  const profiles = seeded.db.profiles;
  return Object.assign(seeded.db, {
    profiles: {
      ...profiles,
      findUnique: (args: { where: Row }) => profiles.findFirst(args),
    },
    tenants: {
      ...none,
      findUnique: () => Promise.resolve({ status: 'active', is_active: true }),
    },
    tenant_security_settings: none,
    public_users: none,
    user_sessions: none,
    user_mfa: none,
    tenant_owner_records: none,
    // The grant reads ask with operators the approver double does not model.
    access_grants: listed(seeded.db.access_grants.rows as Row[]),
    students: listed(LEARNERS),
    staff: listed(STAFF),
    departments: listed([]),
    subjects: listed([]),
    sports_teams: listed([]),
  });
}

interface Caller {
  grants?: Row[];
  actingAt?: string[];
  user?: Row;
}

const DRAFTS_CERTIFICATES = {
  operations: ['learner.certificate_record.version.draft'],
};
const DRAFTS_STAFF = { operations: ['department.manage'] };
const signedIn = (user: Row = {}) => ({
  canActivate: (context: ExecutionContext) => {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      sub: PERSON,
      userId: PERSON,
      tenant_id: TENANT,
      ...user,
    };
    return true;
  },
});

let app: INestApplication | undefined;

async function get(
  url: string,
  caller: Caller,
  module: typeof DepartmentMembershipModule | typeof UxJourneysModule,
) {
  await app?.close();
  const db = database(caller.grants ?? [], caller.actingAt ?? [SCHOOL]);
  const built = await Test.createTestingModule({ imports: [module] })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue({ installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue({ projection: new Set(['BP-REPORT-VIEW-001']) })
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn(caller.user))
    .compile();
  app = built.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return request(app.getHttpServer() as Parameters<typeof request>[0]).get(url);
}

const choices = (query: string, caller: Caller) =>
  get(`/school-records/choices?${query}`, caller, DepartmentMembershipModule);

const answered = (body: unknown) =>
  body as {
    data: { id: string; display_name: string }[];
    meta: { nextCursor: string | null };
  };

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(async () => {
  await app?.close();
  jest.restoreAllMocks();
});

const learnerCaller = { grants: [DRAFTS_CERTIFICATES] };

describe('GET /school-records/choices', () => {
  it('LR-AC-8 SR-AC11 answers a grant holder id, name and position of the acting school only', async () => {
    const res = await choices('kind=staff', { grants: [DRAFTS_STAFF] });
    expect(res.status).toBe(200);
    expect(answered(res.body).data).toEqual([
      { id: id(700), display_name: 'Amani Otieno', position: 'Teacher' },
    ]);
  });

  it('LR-AC-8 answers a school-named approver of a family that uses the list', async () => {
    const res = await choices('kind=learner&limit=1', {
      grants: [
        {
          operations: [approverOperation('student-certificate')],
          effective_to: new Date(Date.now() + 86_400_000),
        },
      ],
    });
    expect(res.status).toBe(200);
    expect(answered(res.body).data).toHaveLength(1);
  });

  it.each<[string, Caller]>([
    ['no grant', {}],
    [
      'a grant at another school',
      { grants: [DRAFTS_CERTIFICATES], actingAt: [SIBLING] },
    ],
    [
      'two schools in the session',
      { grants: [DRAFTS_CERTIFICATES], actingAt: [SCHOOL, SIBLING] },
    ],
    [
      'a support session',
      { grants: [DRAFTS_CERTIFICATES], user: { actorSub: 'support' } },
    ],
  ])('LR-AC-8 SR-AC11 refuses %s', async (_case, caller) => {
    const res = await choices('kind=learner&q=Zawadi', caller);
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain('Zawadi');
  });

  it('LR-AC-9 SR-AC13 reaches a learner the first page does not hold, by name and by the next page', async () => {
    const first = answered((await choices('kind=learner', learnerCaller)).body);
    expect(first.data).toHaveLength(100);
    expect(first.meta.nextCursor).toBe(id(100));
    expect(first.data.map((row) => row.id)).not.toContain(id(500));

    const next = answered(
      (await choices(`kind=learner&cursor=${id(100)}`, learnerCaller)).body,
    );
    expect(next.data.map((row) => row.id)).toEqual([id(101), id(500)]);
    expect(next.meta.nextCursor).toBeNull();

    const found = answered(
      (await choices('kind=learner&q=%20zaWAdi%20learn', learnerCaller)).body,
    );
    expect(found.data.map((row) => row.id)).toEqual([id(500)]);
  });

  it('SR-AC13 finds staff by name, at the acting school only', async () => {
    const res = await choices('kind=staff&q=otie', { grants: [DRAFTS_STAFF] });
    expect(answered(res.body).data.map((row) => row.id)).toEqual([id(700)]);
  });

  it('LR-AC-9 SR-AC13 names asked rows and no row of another school or tenant', async () => {
    const res = await choices(
      `kind=learner&ids=${id(500)},${id(600)},${id(601)},${id(602)}`,
      learnerCaller,
    );
    expect(answered(res.body).data.map((row) => row.id)).toEqual([id(500)]);
    const paged = await choices(
      `kind=learner&q=Zawadi&cursor=${id(500)}`,
      learnerCaller,
    );
    expect(answered(paged.body).data).toEqual([]);
  });

  it.each([
    `q=${'a'.repeat(101)}`,
    'ids=nobody',
    `ids=${Array.from({ length: 101 }, (_, n) => id(n)).join(',')}`,
    'limit=101',
    `school_id=${SIBLING}`,
  ])('SR-AC11 refuses %s', async (query) => {
    const res = await choices(`kind=learner&${query}`, learnerCaller);
    expect(res.status).toBe(400);
  });
});

describe('the acting-school drafting sources', () => {
  const acting = (grants: Row[], at = SCHOOL, user: Row = {}) =>
    new ActingSchoolCapabilities(
      database(grants, [at]) as unknown as PrismaService,
      { user: { sub: PERSON, tenant_id: TENANT, ...user } },
    );
  const held = async (service: ActingSchoolCapabilities) => ({
    activity: await new ActingSchoolActivityGrants(
      service,
    ).grantedOrganizationId(TENANT, PERSON, 'activity.result.record'),
    department: await new ActingSchoolDepartmentGrants(service).grantsFor(
      TENANT,
      PERSON,
    ),
    drafters: await (
      actingSchoolDrafters(
        'T',
        'institution.milestone_definition.version.draft',
      ).useFactory as (a: ActingSchoolCapabilities) => {
        draftingSchools(t: string, p: string): Promise<readonly string[]>;
      }
    )(service).draftingSchools(TENANT, PERSON),
  });
  const ALL = {
    operations: [
      'activity.result.record',
      'department.manage',
      'institution.milestone_definition.version.draft',
    ],
  };
  const NONE = { activity: null, department: [], drafters: [] };

  it('SR-AC9 LR-AC-6 answer the acting school to a live stored grant', async () => {
    await expect(held(acting([ALL]))).resolves.toEqual({
      activity: SCHOOL,
      department: [
        { capability: 'department.manage', organization_id: SCHOOL },
      ],
      drafters: [SCHOOL],
    });
  });

  it.each<[string, () => ActingSchoolCapabilities]>([
    ['no grant', () => acting([])],
    ['a grant at another school', () => acting([ALL], SIBLING)],
    ['a support session', () => acting([ALL], SCHOOL, { actorSub: 'x' })],
    [
      'another tenant in the request',
      () => acting([ALL], SCHOOL, { tenant_id: FOREIGN }),
    ],
  ])('SR-AC9 LR-AC-6 answer nothing with %s', async (_case, service) => {
    await expect(held(service())).resolves.toEqual(NONE);
  });
});

describe('the menu entries of a school-named approver', () => {
  const nomination = (family: string) => ({
    operations: [approverOperation(family)],
    effective_to: new Date(Date.now() + 86_400_000),
  });
  const menu = async (caller: Caller) => {
    const res = await get(
      '/me/capabilities?surface=portal',
      caller,
      UxJourneysModule,
    );
    expect(res.status).toBe(200);
    return (res.body as { items: { operation_id: string }[] }).items.map(
      (item) => item.operation_id,
    );
  };

  it.each([
    ['student-achievement', 'learner.record.version.list'],
    ['staff_department', 'staffing.department_membership.version.list'],
    ['staff_subject_assignment', 'staffing.subject_assignment.version.list'],
    [
      'developmental_milestone',
      'institution.milestone_definition.version.list',
    ],
    [
      'analytics.participation_definition',
      'analytics.participation_definition.version_list',
    ],
  ])(
    'LR-AC-7 SR-AC10 the approver of %s is answered %s',
    async (family, list) => {
      await expect(menu({ grants: [nomination(family)] })).resolves.toContain(
        list,
      );
    },
  );

  it.each<[string, Caller]>([
    ['no nomination', {}],
    [
      'a nomination at another school',
      { grants: [nomination('staff_department')], actingAt: [SIBLING] },
    ],
    [
      'a support session',
      {
        grants: [nomination('staff_department')],
        user: { actorSub: 'support' },
      },
    ],
  ])('LR-AC-7 SR-AC10 no entry with %s', async (_case, caller) => {
    await expect(menu(caller)).resolves.not.toContain(
      'staffing.department_membership.version.list',
    );
  });
});
