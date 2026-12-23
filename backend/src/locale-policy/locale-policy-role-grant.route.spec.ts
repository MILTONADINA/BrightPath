/**
 * features/feature-24, "Who holds a locale-policy capability on the school
 * routes", LG-3 to LG-7 (PROVISIONAL), over HTTP: the twelve role-held routes with
 * the real controllers, the real capability guard and source, and the real
 * services, against stored grant rows. The holder is the school
 * administrator's role grant carrying the requirement (first-school role
 * catalogue). Only the identity step is a stand-in, and the release admission
 * guard is opened: these operations stay closed until a release admits them,
 * which is not what this file proves.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { LocalePolicySettingsController } from '../settings/locale-policy.controller';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectInForceController } from './locale-policy-subject-in-force.controller';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const SIBLING = '00000000-0000-4000-8000-0000000000c2';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
const ISSUER = '00000000-0000-4000-8000-0000000000d2';
const RECORD = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f1';

type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

/** Applies the filters sent; an unknown operator fails the test. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const table = (rows: Row[]) => {
  const found = ({ where, take }: { where: Row; take?: number }) =>
    rows.filter((row) => matches(row, where)).slice(0, take);
  return {
    findMany: (query: { where: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
};

const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000);

const roleGrant = (role: string | null, overrides: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  granted_by: ISSUER,
  role,
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});
const administrator = (overrides: Row = {}) =>
  roleGrant('school_administrator', overrides);

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
});

const version = (id: string, school: string, tenant: string): Row => ({
  id,
  tenant_id: tenant,
  organization_id: school,
  status: 'active',
  version_no: 1,
  prior_version_id: null,
  schema_variant_id: null,
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
});
const structureRow = (id = RECORD, school = SCHOOL, tenant = TENANT): Row => ({
  ...version(id, school, tenant),
  institution_type: 'school',
  academic_levels: [],
});
const subjectRow = (id = RECORD, school = SCHOOL, tenant = TENANT): Row => ({
  ...version(id, school, tenant),
  subject_key: id,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: null,
});

interface World {
  grants?: Row[];
  revoked?: string[];
  impersonated?: boolean;
  structures?: Row[];
  subjects?: Row[];
  validated?: boolean;
}

/** The stored rows. A role label alone says admin; only grants are read. */
const stored = (world: World) => ({
  access_grants: table(world.grants ?? []),
  access_grant_revocations: table(
    (world.revoked ?? []).map((id) => ({ tenant_id: TENANT, grant_id: id })),
  ),
  organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
  user_roles: table([
    {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: PERSON,
      role: 'admin',
    },
  ]),
});

async function appOver(world: World) {
  const write = jest.fn(() => Promise.resolve({ id: 'next-version' }));
  const read = jest.fn(() => Promise.resolve(null));
  const list = jest.fn(() => Promise.resolve([]));
  const structures = table(world.structures ?? [structureRow()]);
  const subjects = table(world.subjects ?? [subjectRow()]);
  type Query = { where: Row; take?: number };
  // A query on effective dates is an in-force read: nothing is in force here.
  const dated = (query: Query) =>
    ['OR', 'AND', 'effective_from'].some((key) => key in query.where);
  const stores = {
    structureList: jest.fn((query: Query) => structures.findMany(query)),
    structureById: jest.fn((query: Query) => structures.findFirst(query)),
    subjectList: jest.fn((query: Query) => subjects.findMany(query)),
    subjectById: jest.fn((query: Query) => subjects.findFirst(query)),
    jurisdiction: jest.fn(() => Promise.resolve(null)),
    variants: jest.fn(() => Promise.resolve([])),
  };
  const records = {
    jurisdiction_profiles: { findFirst: stores.jurisdiction },
    institution_schema_variants: { findMany: stores.variants },
    tenants: {
      findUnique: () => Promise.resolve({ timezone: 'Africa/Nairobi' }),
    },
    academic_level_structures: {
      findFirst: (query: Query) =>
        'id' in query.where ? stores.structureById(query) : read(),
      findMany: stores.structureList,
    },
    academic_subject_versions: {
      findFirst: stores.subjectById,
      findMany: (query: Query) =>
        dated(query) ? list() : stores.subjectList(query),
    },
  };
  const prisma = { ...stored(world), ...records, $transaction: write };
  const moduleRef = await Test.createTestingModule({
    controllers: [
      LocalePolicyLevelStructureController,
      // Before the subject controller, as in the module: `in-force` is no id.
      LocalePolicySubjectInForceController,
      LocalePolicySubjectController,
      LocalePolicySettingsController,
    ],
    providers: [
      LocalePolicyCapabilityGuard,
      LocalePolicyCapabilityService,
      LocalePolicyLevelStructureService,
      LocalePolicySubjectService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(LocalePolicyAdmissionGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...(world.impersonated && { impersonationSessionId: 'session' }),
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  // The application's own pipe, where a DTO bound is what is being proved.
  if (world.validated) app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return { app, write, reads: [read, list, ...Object.values(stores)] };
}

const EFFECTIVE = '2027-01-01';
const LEVELS = [{ code: 'G1', name: 'Grade 1', ordinal: 1 }];

type Send = (app: INestApplication, school: string) => request.Test;

const post = (
  app: INestApplication,
  path: string,
  query: Row,
  body: Row,
): request.Test =>
  request(app.getHttpServer() as never)
    .post(path)
    .query(query)
    .set('idempotency-key', INTENT)
    .send({ intent_id: INTENT, ...body });

const get = (app: INestApplication, path: string, school: string) =>
  request(app.getHttpServer() as never)
    .get(path)
    .query({ organization_id: school });

const LEVEL_PATH = '/academic/level-structures';
const SUBJECT_PATH = '/academic/subject-versions';

/** The routes whose release entry cites a requirement the role holds. */
const ROUTES: ReadonlyArray<readonly [string, Send]> = [
  [
    'level structure create',
    (app, school) =>
      post(
        app,
        LEVEL_PATH,
        {},
        { organization_id: school, levels: LEVELS, effective_from: EFFECTIVE },
      ),
  ],
  [
    'level structure supersede (J049)',
    (app, school) =>
      post(
        app,
        `${LEVEL_PATH}/${RECORD}/supersede`,
        { organization_id: school },
        { levels: LEVELS, effective_from: EFFECTIVE, base_version_no: 1 },
      ),
  ],
  [
    'level structure in force',
    (app, school) => get(app, `${LEVEL_PATH}/in-force`, school),
  ],
  [
    'subject create',
    (app, school) =>
      post(
        app,
        SUBJECT_PATH,
        {},
        {
          organization_id: school,
          code: 'MATH',
          name: 'Mathematics',
          effective_from: EFFECTIVE,
        },
      ),
  ],
  [
    'subject supersede (J050)',
    (app, school) =>
      post(
        app,
        `${SUBJECT_PATH}/${RECORD}/supersede`,
        { organization_id: school },
        { name: 'Mathematics', effective_from: EFFECTIVE, base_version_no: 1 },
      ),
  ],
  [
    'subject archive',
    (app, school) =>
      post(
        app,
        `${SUBJECT_PATH}/${RECORD}/archive`,
        { organization_id: school },
        { effective_to: EFFECTIVE, base_version_no: 1 },
      ),
  ],
  [
    'subjects in force',
    (app, school) => get(app, `${SUBJECT_PATH}/in-force`, school),
  ],
  ['level structure list', (app, school) => get(app, LEVEL_PATH, school)],
  [
    'level structure by id',
    (app, school) => get(app, `${LEVEL_PATH}/${RECORD}`, school),
  ],
  ['subject list', (app, school) => get(app, SUBJECT_PATH, school)],
  [
    'subject by id',
    (app, school) => get(app, `${SUBJECT_PATH}/${RECORD}`, school),
  ],
  [
    'locale settings view',
    (app, school) => get(app, '/settings/locale-policy', school),
  ],
];

/** What an answer did: its class, and whether any record was touched. */
async function outcomeOf(world: World, send: Send, school: string) {
  const built = await appOver(world);
  try {
    const answer = await send(built.app, school);
    const touched =
      built.write.mock.calls.length +
      built.reads.reduce((sum, read) => sum + read.mock.calls.length, 0);
    return {
      status: answer.status < 300 ? 'ok' : answer.status,
      touched: touched > 0,
    };
  } finally {
    await built.app.close();
  }
}

describe.each(ROUTES)('%s', (_name, send) => {
  const run = (world: World, school = SCHOOL) => outcomeOf(world, send, school);

  it("admits the school administrator's role grant", async () => {
    expect(await run({ grants: [administrator()] })).toEqual({
      status: 'ok',
      touched: true,
    });
  });

  it('refuses a sibling school as not found', async () => {
    expect(await run({ grants: [administrator()] }, SIBLING)).toEqual({
      status: 404,
      touched: false,
    });
  });

  it.each<[string, World]>([
    ['a person with an admin role label and no grant', {}],
    [
      'a grant of another tenant',
      { grants: [administrator({ tenant_id: OTHER_TENANT })] },
    ],
    [
      'an ended grant',
      { grants: [administrator({ effective_to: hoursFromNow(-0.5) })] },
    ],
    ['a revoked grant', { grants: [administrator()], revoked: ['grant-1'] }],
    ['a teacher', { grants: [roleGrant('teacher')] }],
    ['a finance approver', { grants: [roleGrant('finance_approver')] }],
    [
      'a named grant of another kind of capability',
      {
        grants: [roleGrant(null, { operations: ['academic.level.write'] })],
      },
    ],
    [
      'an impersonated request',
      { grants: [administrator()], impersonated: true },
    ],
  ])('refuses %s', async (_case, world) => {
    expect(await run(world)).toEqual({ status: 403, touched: false });
  });
});

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** LG-6: what the reads return to the holder, and no further. */
describe.each([
  ['level structures', LEVEL_PATH, structureRow, 'structures'],
  ['subject versions', SUBJECT_PATH, subjectRow, 'subjects'],
] as const)('LG-6 %s', (_name, path, row, key) => {
  interface Page {
    pagination: string;
    data: { id: string }[];
    meta: { nextCursor: string | null; complete: boolean };
  }

  async function ask(rows: Row[], target: string, query: Row = {}) {
    const built = await appOver({
      grants: [administrator()],
      [key]: rows,
      validated: 'limit' in query,
    });
    try {
      return await request(built.app.getHttpServer() as never)
        .get(target)
        .query({ organization_id: SCHOOL, ...query });
    } finally {
      await built.app.close();
    }
  }

  const mixed = [
    row(id(1)),
    row(id(2), SIBLING),
    row(id(3), SCHOOL, OTHER_TENANT),
  ];

  it('lists the school only, not a sibling school or another tenant', async () => {
    const answer = await ask(mixed, path);
    expect(answer.status).toBe(200);
    expect((answer.body as Page).data.map((r) => r.id)).toEqual([id(1)]);
  });

  it.each([2, 3])(
    'answers not found for record %i, of another school or tenant',
    async (n) => {
      expect((await ask(mixed, `${path}/${id(n)}`)).status).toBe(404);
    },
  );

  const many = Array.from({ length: 101 }, (_, i) => row(id(i + 1)));

  it.each<[string, Row, number]>([
    ['by default', {}, 25],
    ['at most', { limit: 100 }, 100],
  ])('pages %s', async (_case, query, size) => {
    const page = (await ask(many, path, query)).body as Page;
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(page.data).toHaveLength(size);
    expect(page.meta).toEqual({ nextCursor: id(size), complete: false });
  });

  it('continues after the cursor and says when it is complete', async () => {
    const page = (await ask(many, path, { limit: 100, after: id(100) }))
      .body as Page;
    expect(page.data.map((r) => r.id)).toEqual([id(101)]);
    expect(page.meta).toEqual({ nextCursor: null, complete: true });
  });

  it('refuses a page size over 100', async () => {
    expect((await ask(many, path, { limit: 101 })).status).toBe(400);
  });
});
