import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
  type GrantStoreFake,
} from '../auth/role-grants/role-grants.spec-helper';
import { CreateAcademicPeriodVersionDto } from './dto/tertiary-academic-period.dto';
import {
  draftAcademicPeriod,
  listAcademicPeriodDrafts,
} from './university-academic-period-draft.helper';
import { UniversityModule } from './university.module';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';

/*
 * FR-002 / BP-BLUEPRINT-0504-001 / US-88.2: effective-dated academic period
 * versions through the real module, routes, guard and services. Only SupabaseGuard is
 * replaced, to say who is signed in; SchoolCapabilityGuard reads stored
 * access_grants rows (no user_roles table exists here). One person drafts and
 * another publishes. The in-memory Prisma double implements only the calls
 * these paths make and rolls the state back when a transaction throws, so each
 * refusal can be checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  organizations: Row[];
  versions: Row[];
  drafts: Row[];
  audit: Row[];
}

const TENANT = TENANT_A;
const SCHOOL = SCHOOL_A;
const AUTHOR = STAFF;
const PUBLISHER = STAFF_2;
const BASE = '/tertiary/academic-periods';
const PERIOD = '2026-main';

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object') {
      const c = cond as Record<string, unknown>;
      if ('lte' in c) return (row[key] as Date) <= (c.lte as Date);
    }
    return row[key] === cond;
  });
}

function sorted(rows: Row[], orderBy?: Record<string, 'asc' | 'desc'>): Row[] {
  if (!orderBy) return rows;
  const [[key, dir]] = Object.entries(orderBy);
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key] as number | Date;
    const y = b[key] as number | Date;
    return (x > y ? 1 : x < y ? -1 : 0) * sign;
  });
}

/** The drafts table, read and written only by the helper's three statements. */
function draftStatements(state: State) {
  const scoped = (tenant: unknown, column: string, value: unknown) =>
    state.drafts.filter((d) => d.tenant_id === tenant && d[column] === value);
  return {
    $executeRaw: (query: Prisma.Sql | TemplateStringsArray) => {
      // The audit chain's advisory lock arrives as a tagged template.
      if ('raw' in query) return Promise.resolve(0);
      if (!query.sql.includes('INTO public.tertiary_academic_period_drafts'))
        throw new Error('unmodelled statement');
      const [tenant_id, intent_id, organization_id, period_key, payload, by] =
        query.values as string[];
      if (scoped(tenant_id, 'intent_id', intent_id).length > 0)
        return Promise.resolve(0);
      state.drafts.push({
        tenant_id,
        intent_id,
        organization_id,
        period_key,
        payload: JSON.parse(payload) as unknown,
        author_id: by,
        created_at: new Date(),
      });
      return Promise.resolve(1);
    },
    $queryRaw: (query: Prisma.Sql) => {
      if (!query.sql.includes('public.tertiary_academic_period_drafts'))
        throw new Error('unmodelled statement');
      const [tenant, key] = query.values;
      const column = query.sql.includes('ORDER BY')
        ? 'organization_id'
        : 'intent_id';
      return Promise.resolve(scoped(tenant, column, key));
    },
  };
}

function buildPrisma(state: State, grants: GrantStoreFake) {
  const statements = draftStatements(state);
  const tx = {
    access_grants: grants.access_grants,
    access_grant_revocations: grants.access_grant_revocations,
    organizations: {
      findFirst: ({ where }: { where: Row }) =>
        state.organizations.find((o) => matches(o, where)) ?? null,
      findMany: grants.organizations.findMany,
    },
    tertiary_academic_period_versions: {
      findFirst: ({ where, orderBy }: { where: Row; orderBy?: Row }) =>
        sorted(
          state.versions.filter((v) => matches(v, where)),
          orderBy as Record<string, 'asc' | 'desc'> | undefined,
        )[0] ?? null,
      findMany: ({
        where,
        orderBy,
        take,
      }: {
        where: Row;
        orderBy?: Row;
        take?: number;
      }) =>
        sorted(
          state.versions.filter((v) => matches(v, where)),
          orderBy as Record<string, 'asc' | 'desc'> | undefined,
        ).slice(0, take ?? undefined),
      create: ({ data }: { data: Row }) => {
        const row = { id: `pv-${state.versions.length + 1}`, ...data };
        state.versions.push(row);
        return row;
      },
    },
    ...auditFactsTableFake(),
    ...statements,
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        state.audit.push({ ...data });
        return data;
      },
    },
  };
  return {
    ...tx,
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => {
      const before = structuredClone(state);
      try {
        return await fn(tx);
      } catch (error) {
        Object.assign(state, before);
        throw error;
      }
    },
  };
}

const semesterBody = (overrides: Record<string, unknown> = {}) => ({
  intent_id: 'period-1',
  organization_id: SCHOOL,
  period_key: PERIOD,
  base_version: 0,
  model: 'semester',
  timezone: 'Africa/Lagos',
  start_date: '2026-09-01',
  end_date: '2026-12-10',
  registration_start: '2026-08-10',
  registration_end: '2026-08-28',
  add_drop_end: '2026-09-20',
  mid_break_start: '2026-10-12',
  mid_break_end: '2026-10-16',
  exam_start: '2026-12-14',
  exam_end: '2026-12-18',
  result_publication_date: '2026-12-22',
  effective_from: '2026-09-01',
  ...overrides,
});

const blockBody = (overrides: Record<string, unknown> = {}) => ({
  intent_id: 'period-2',
  organization_id: SCHOOL,
  period_key: PERIOD,
  base_version: 1,
  model: 'block',
  timezone: 'Africa/Lagos',
  start_date: '2027-01-20',
  end_date: '2027-03-10',
  registration_start: '2027-01-02',
  registration_end: '2027-01-12',
  add_drop_end: '2027-01-25',
  exam_start: '2027-03-12',
  exam_end: '2027-03-16',
  result_publication_date: '2027-03-20',
  effective_from: '2027-01-15',
  ...overrides,
});

let app: INestApplication;
let state: State;
let grants: GrantStoreFake;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  state = {
    organizations: [{ id: SCHOOL, tenant_id: TENANT }],
    versions: [],
    drafts: [],
    audit: [],
  };
  grants = grantStoreFake();
  for (const principal_id of [AUTHOR, PUBLISHER]) {
    seedGrant(grants, { principal_id });
  }
  const module = await Test.createTestingModule({
    imports: [PrismaModule, UniversityModule],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(buildPrisma(state, grants))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        req.user = { sub: req.headers['x-test-user'], tenant_id: TENANT };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(() => app.close());

const post = (path: string, body: object, user: string) =>
  request(app.getHttpServer())
    .post(`${BASE}/${path}`)
    .set('x-test-user', user)
    .send(body);
const draft = (body: object, user = AUTHOR) => post('drafts', body, user);
const release = (body: object, user = PUBLISHER) =>
  post('versions', body, user);
/** The author drafts the values; returns the state before publication. */
const drafted = async (body: object) => {
  await draft(body).expect(201);
  return JSON.stringify(state);
};
const publish = async (overrides: Record<string, unknown> = {}) => {
  await drafted(semesterBody(overrides));
  return release(semesterBody(overrides));
};
const publishBlock = async (overrides: Record<string, unknown> = {}) => {
  await drafted(blockBody(overrides));
  return release(blockBody(overrides));
};
const read = (path: string, on?: string) =>
  request(app.getHttpServer())
    .get(`${BASE}/${PERIOD}/${path}`)
    .set('x-test-user', PUBLISHER)
    .query({ organization_id: SCHOOL, ...(on ? { on } : {}) });
/** Publishes drafted values and requires one coded refusal that writes nothing. */
const refused = async (body: object, status: number, code: string) => {
  const snapshot = await drafted(body);
  const response = await release(body).expect(status);
  expect(response.body).toMatchObject({ code });
  expect(JSON.stringify(state)).toBe(snapshot);
};

describe('FR-002 academic period versions (BP-BLUEPRINT-0504-001, US-88.2)', () => {
  it('FR-002 publishes version 1 for the selected model with its timezone and intervals, and publishes no results', async () => {
    const result = await publish();

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      status: 'applied',
      period_key: PERIOD,
      organization_id: SCHOOL,
      version: 1,
      model: 'semester',
      calendar: { calendarPublished: true, resultsPublished: false },
    });
    expect(state.versions).toHaveLength(1);
    expect(state.versions[0]).toMatchObject({
      version: 1,
      model: 'semester',
      timezone: 'Africa/Lagos',
      mid_break_start: new Date('2026-10-12T00:00:00Z'),
      effective_from: new Date('2026-09-01T00:00:00Z'),
      actor_id: PUBLISHER,
    });
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.academic_period.version_drafted',
        user_id: AUTHOR,
        school_id: SCHOOL,
      }),
      expect.objectContaining({
        action: 'tertiary.academic_period.version_published',
        user_id: PUBLISHER,
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-002 replays the same intent without a second version', async () => {
    const first = await publish();
    const snapshot = JSON.stringify(state);

    const retry = await publish();

    expect(retry.body).toEqual({ ...first.body, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 keeps the semester version and switches to blocks from a later effective date', async () => {
    await publish();
    await publishBlock();

    expect(state.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(state.versions[0].model).toBe('semester');
    const before = await read('effective', '2026-12-01').expect(200);
    const after = await read('effective', '2027-02-01').expect(200);
    expect(before.body).toMatchObject({ version: 1, model: 'semester' });
    expect(after.body).toMatchObject({
      version: 2,
      model: 'block',
      effectiveFrom: '2027-01-15',
    });
    const history = await read('versions').expect(200);
    expect((history.body as Row[]).map((v) => v.model)).toEqual([
      'semester',
      'block',
    ]);
  });

  it('FR-002 refuses a missing model with no default and writes nothing', async () => {
    await refused(
      semesterBody({ model: undefined }),
      422,
      'ACADEMIC_PERIOD_MODEL_NOT_SELECTED',
    );
    expect(state.versions).toHaveLength(0);
  });

  it('FR-002 refuses an invalid school timezone and writes nothing', async () => {
    await refused(
      semesterBody({ timezone: 'Mars/Olympus' }),
      422,
      'ACADEMIC_PERIOD_TIMEZONE_INVALID',
    );
  });

  it('FR-002 refuses a missing interval instead of inferring it', async () => {
    await refused(
      semesterBody({ exam_end: undefined }),
      422,
      'ACADEMIC_PERIOD_DATE_MISSING',
    );
  });

  it('FR-002 refuses intervals in an invalid order under the selected model', async () => {
    await refused(
      semesterBody({ exam_end: '2026-12-13' }),
      422,
      'ACADEMIC_PERIOD_INTERVAL_ORDER_INVALID',
    );
  });

  it('FR-002 refuses a mid-period break outside the term', async () => {
    await refused(
      semesterBody({ mid_break_end: '2027-01-01' }),
      422,
      'ACADEMIC_PERIOD_BREAK_OUTSIDE_TERM',
    );
  });

  it('FR-002 refuses a stale base version and preserves the prior version', async () => {
    await publish();

    await refused(blockBody({ base_version: 0 }), 409, 'STALE_PERIOD_BASE');
  });

  it('FR-002 refuses an effective date that is not after the prior version', async () => {
    await publish();

    await refused(
      blockBody({ effective_from: '2026-09-01' }),
      422,
      'ACADEMIC_PERIOD_INTERVAL_ORDER_INVALID',
    );
  });

  it('FR-002 refuses a school outside the caller scope', async () => {
    const snapshot = JSON.stringify(state);
    const outside = semesterBody({ organization_id: SCHOOL_A2 });

    for (const response of [await draft(outside), await release(outside)]) {
      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ message: 'School not found' });
    }
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 service level: the services and draft helper refuse a scope that excludes the school', async () => {
    const context = {
      tenantId: TENANT,
      userId: AUTHOR,
      roleRows: [],
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL_A2],
      },
    };
    const dto = plainToInstance(CreateAcademicPeriodVersionDto, semesterBody());
    const reads = app.get(UniversityAcademicPeriodReadService);
    const query = { organization_id: SCHOOL, on: '2026-10-01' };
    const snapshot = JSON.stringify(state);
    const calls = [
      () =>
        app.get(UniversityAcademicPeriodService).createVersion(context, dto),
      () => reads.listVersions(context, PERIOD, query),
      () => reads.effectiveOn(context, PERIOD, query),
      () => draftAcademicPeriod(app.get(PrismaService), context, dto),
      async () =>
        listAcademicPeriodDrafts(app.get(PrismaService), context, query),
    ];

    for (const call of calls) {
      await expect(call()).rejects.toMatchObject({
        response: { code: 'ACADEMIC_PERIOD_SCHOOL_SCOPE_REFUSED' },
      });
    }
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses publication with no stored draft, or with other values than drafted', async () => {
    const none = await release(semesterBody()).expect(409);
    expect(none.body).toMatchObject({ code: 'ACADEMIC_PERIOD_DRAFT_REQUIRED' });

    const snapshot = await drafted(semesterBody());
    const changed = await release(
      semesterBody({ exam_end: '2026-12-19' }),
    ).expect(409);
    expect(changed.body).toMatchObject({
      code: 'ACADEMIC_PERIOD_DRAFT_REQUIRED',
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 lists the drafts of the named school only', async () => {
    await drafted(semesterBody());

    const response = await request(app.getHttpServer())
      .get(`${BASE}/drafts`)
      .set('x-test-user', PUBLISHER)
      .query({ organization_id: SCHOOL })
      .expect(200);

    expect(response.body).toEqual({
      items: [
        expect.objectContaining({ intent_id: 'period-1', author_id: AUTHOR }),
      ],
      pagination: 'STATIC_BOUNDED',
    });
  });

  it('FR-002 refuses publication by the author of the draft', async () => {
    const snapshot = await drafted(semesterBody());

    const response = await release(semesterBody(), AUTHOR).expect(403);

    expect(response.body).toMatchObject({
      code: 'ACADEMIC_PERIOD_SELF_PUBLICATION',
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it.each([
    ['no grant', () => (grants.access_grants.rows.length = 0)],
    [
      'only revoked grants',
      () =>
        grants.access_grants.rows.forEach((g) =>
          grants.access_grant_revocations.rows.push({
            tenant_id: TENANT,
            grant_id: g.id,
          }),
        ),
    ],
    [
      'only grants of another tenant',
      () => grants.access_grants.rows.forEach((g) => (g.tenant_id = TENANT_B)),
    ],
  ])('FR-002 refuses a signed-in person with %s', async (_name, arrange) => {
    arrange();
    const snapshot = JSON.stringify(state);

    await draft(semesterBody()).expect(403);
    await release(semesterBody()).expect(403);
    await read('versions').expect(403);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 reports no version for a date before the first effective date', async () => {
    await publish();

    const response = await read('effective', '2026-06-01').expect(404);
    expect(response.body).toMatchObject({
      code: 'ACADEMIC_PERIOD_NOT_EFFECTIVE',
    });
  });

  it('FR-002 DTO rejects a date that is not a calendar day', () => {
    const dto = plainToInstance(
      CreateAcademicPeriodVersionDto,
      semesterBody({ start_date: '01/09/2026' }),
    );
    expect(validateSync(dto).map((e) => e.property)).toContain('start_date');
  });
});

describe('US-88.2 academic periods are an effective-dated model (BP-BLUEPRINT-0504-AC-001)', () => {
  it('US-88.2 switching from semesters to blocks keeps history, infers no dates and publishes no results', async () => {
    const first = await publish();
    const switched = await publishBlock();

    expect((first.body as { calendar: object }).calendar).toEqual({
      calendarPublished: true,
      resultsPublished: false,
    });
    expect(switched.body).toMatchObject({ version: 2, model: 'block' });
    expect(state.versions[0]).toMatchObject({ version: 1, model: 'semester' });
    expect(state.versions[1]).toMatchObject({
      version: 2,
      model: 'block',
      effective_from: new Date('2027-01-15T00:00:00Z'),
      mid_break_start: null,
      mid_break_end: null,
    });
    await refused(
      blockBody({
        intent_id: 'period-3',
        base_version: 2,
        start_date: undefined,
      }),
      422,
      'ACADEMIC_PERIOD_DATE_MISSING',
    );
    expect(state.versions).toHaveLength(2);
  });
});
