import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { ExecutionContext } from '@nestjs/common';
import requestHttp from 'supertest';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { buildTertiaryPrisma } from './university-tertiary-prisma.spec-helper';
import { resolveRegistrationWindow } from './university-registration-period-window.helper';
import {
  AcademicPeriodQueryDto,
  CreateAcademicPeriodVersionDto,
} from './dto/tertiary-academic-period.dto';
import { TertiaryAcademicPeriodController } from './tertiary-academic-period.controller';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-002 / BP-BLUEPRINT-0504-001 / US-88.2: effective-dated academic period
 * versions through the real controller and services. The in-memory Prisma
 * double implements only the calls these paths make and rolls the state back
 * when a transaction throws, so each refusal can be checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  organizations: Row[];
  versions: Row[];
  audit: Row[];
}

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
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

function publisherRequest(school: string | null = null) {
  const req = universityTestRequest(TENANT, 'user-1', 'registrar', school);
  Object.assign(req.user!, { sessionId: 'session-1' });
  req.organizationScope = {
    tenantWide: false,
    organizationIds: [school ?? SCHOOL],
  };
  const snapshot = {
    kind: 'request',
    subjectId: 'user-1',
    tenantId: TENANT,
    leafSchoolId: SCHOOL,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2' as const,
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    mfa: { sessionProven: true },
  };
  attachSnapshot(req, snapshot);
  return req;
}

function buildPrisma(state: State, seeded = true) {
  const semesters: Row[] = [];
  const links: Row[] = [];
  const extra = buildTertiaryPrisma({
    tertiary_offering_publications: [],
    tertiary_semester_links: links,
    semesters,
    academic_years: [
      {
        tenant_id: TENANT,
        id: 'year',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2027-12-31'),
      },
    ],
    tertiary_period_drafts: seeded
      ? [semesterBody()].map((body) => ({
          id: 'first',
          published: false,
          created_at: new Date('2026-01-01'),
          ...body,
          tenant_id: TENANT,
          author_id: 'author',
          payload: JSON.stringify(body),
        }))
      : [],
  });
  const tx = {
    $queryRaw: (query: { sql: string }) =>
      query.sql.includes('auth.mfa_factors')
        ? [{ factor_id: 'factor', elevated_at: new Date(), principal_epoch: 1 }]
        : [{ now: new Date() }],
    $executeRaw: async () => 1,
    profiles: { findFirst: () => ({ status: 'active', archived_at: null }) },
    access_grants: {
      findMany: () => [
        { id: 'grant', organization_id: SCHOOL, mfa_condition: 'NONE' },
      ],
    },
    access_grant_revocations: { findMany: () => [] },
    semesters: extra.semesters,
    tertiary_offering_publications: extra.tertiary_offering_publications,
    tertiary_semester_links: extra.tertiary_semester_links,
    academic_years: extra.academic_years,
    tertiary_period_drafts: extra.tertiary_period_drafts,
    organizations: {
      findFirst: ({ where }: { where: Row }) =>
        state.organizations.find((o) =>
          matches(o, where.AND ? { id: SCHOOL } : where),
        ) ?? null,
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
        if (seeded && state.versions.length === 1) {
          const body = blockBody();
          extra.tertiary_period_drafts.create({
            data: {
              ...body,
              tenant_id: TENANT,
              author_id: 'author',
              payload: JSON.stringify(body),
              published: false,
            },
          });
        }
        return row;
      },
    },
    ...auditFactsFake(),
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        state.audit.push({ ...data });
        return data;
      },
    },
  };
  return {
    tx,
    links,
    semesters,
    tertiary_period_drafts: tx.tertiary_period_drafts,
    tertiary_academic_period_versions: tx.tertiary_academic_period_versions,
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

it('J094-AC1 admits stored school grants only and separates draft and publication', async () => {
  const state: State = {
    organizations: [{ id: SCHOOL, tenant_id: TENANT }],
    versions: [],
    audit: [],
  };
  const db = buildPrisma(state, false);
  let subjectId = 'author';
  let tenantId = TENANT;
  let impersonate = false;
  let proven = true;
  let operation = 'tertiary.academic_period.draft';
  const grants = jest.fn(({ where }) => {
    if (where.tenant_id !== TENANT || !operation) return [];
    if (!where.role && !JSON.stringify(where).includes(operation)) return [];
    return [{ id: 'grant', organization_id: SCHOOL, mfa_condition: 'NONE' }];
  });
  let revoked = false;
  let expired = false;
  const store = {
    ...db,
    idempotency_keys: idempotencyKeyStore(),
    $transaction: (work: (tx: object) => Promise<unknown>) =>
      db.$transaction(async (tx) =>
        work({
          ...tx,
          $queryRaw: (query: { sql: string }) =>
            expired && query.sql.includes('auth.mfa_factors')
              ? []
              : tx.$queryRaw(query),
          $executeRaw: async () => 1,
          organizations: { findFirst: () => ({ id: SCHOOL }) },
          profiles: {
            findFirst: () => ({ status: 'active', archived_at: null }),
          },
          access_grants: { findMany: revoked ? () => [] : grants },
          access_grant_revocations: { findMany: () => [] },
        }),
      ),
    organizations: { findFirst: () => ({ id: SCHOOL }) },
    profiles: { findFirst: () => ({ status: 'active', archived_at: null }) },
    access_grants: { findMany: grants },
    access_grant_revocations: { findMany: () => [] },
  };
  const module = await Test.createTestingModule({
    controllers: [TertiaryAcademicPeriodController],
    providers: [
      UniversityAcademicPeriodService,
      UniversityAcademicPeriodReadService,
      { provide: PrismaService, useValue: store },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest();
        req.user = {
          sub: subjectId,
          sessionId: 'session-1',
          tenant_id: tenantId,
          actorSub: impersonate ? 'support' : undefined,
        };
        const snapshot = {
          kind: 'request',
          subjectId,
          tenantId,
          leafSchoolId: SCHOOL,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2' as const,
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
          mfa: { sessionProven: proven },
        };
        attachSnapshot(req, snapshot);
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  const http = requestHttp(app.getHttpServer());
  const base = '/tertiary/academic-periods';
  const list = () =>
    http.get(`${base}/${PERIOD}/versions`).query({ organization_id: SCHOOL });
  const publish = () => http.post(`${base}/versions`).send(semesterBody());
  try {
    await list().expect(200);
    await http
      .get(`${base}/${PERIOD}/versions`)
      .query({ organization_id: 'other' })
      .expect(403);
    impersonate = true;
    grants.mockClear();
    await list().expect(403);
    expect(grants).not.toHaveBeenCalled();
    impersonate = false;
    tenantId = 'other';
    await list().expect(403);
    tenantId = TENANT;
    operation = '';
    await list().expect(403);
    operation = 'tertiary.academic_period.draft';
    await publish().expect(403);
    const keyed = () =>
      http
        .post(`${base}/versions`)
        .set('Idempotency-Key', 'idem-calendar-1')
        .send(semesterBody());
    operation = 'tertiary.academic_period.publish';
    subjectId = 'publisher';
    await keyed().expect(403);
    subjectId = 'author';
    operation = 'tertiary.academic_period.draft';
    const older = semesterBody({ intent_id: 'earlier' });
    await http.post(`${base}/drafts`).send(older).expect(201);
    await http.post(`${base}/drafts`).send(semesterBody()).expect(201);
    operation = 'tertiary.academic_period.publish';
    await publish().expect(403);
    subjectId = 'publisher';
    proven = false;
    await publish().expect(403);
    proven = true;
    await http.post(`${base}/versions`).send(older).expect(409);
    expect(state.versions).toHaveLength(0);
    revoked = true;
    await publish().expect(403);
    expect(state.versions).toHaveLength(0);
    expect(db.semesters).toHaveLength(0);
    revoked = false;
    expired = true;
    await keyed().expect(403);
    expect(db.semesters).toHaveLength(0);
    expired = false;
    jest.spyOn(db.tx.academic_years, 'findMany').mockReturnValueOnce([]);
    await keyed().expect(409);
    expect(state.versions).toHaveLength(0);
    await keyed().expect(200);
    operation = '';
    await keyed().expect(403);
    operation = 'tertiary.academic_period.publish';
    proven = false;
    await keyed().expect(403);
    proven = true;
    await keyed().expect(200);
    expired = true;
    await keyed().expect(403);
    expired = false;
    await publish().expect(200);
    expect(state.versions).toHaveLength(1);
    expect(db.semesters).toMatchObject([{ semester_name: PERIOD }]);
    expect(db.links).toMatchObject([
      { period_key: PERIOD, period_version: 1, organization_id: SCHOOL },
    ]);
    const original = db.semesters[0].id;
    // J094-AC2: feed the actual projection to the offering window, not a
    // separately seeded semester with an assumed owner.
    const windowAt = (organizationId: string) =>
      module.get(PrismaService).$transaction((tx) =>
        resolveRegistrationWindow(tx, {
          tenantId: TENANT,
          organizationId,
          offeringIds: ['unpublished-offering'],
          semester: {
            id: String(original),
            registration_start: db.semesters[0].registration_start as Date,
            add_drop_deadline: db.semesters[0].add_drop_deadline as Date,
          },
          phase: 'registration',
          now: new Date('2026-08-15T12:00:00Z'),
        }),
      );
    await expect(windowAt(SCHOOL)).resolves.toMatchObject({ open: true });
    await expect(windowAt('school-b')).resolves.toMatchObject({ open: false });
    const clash = semesterBody({ period_key: 'other', intent_id: 'other' });
    operation = 'tertiary.academic_period.draft';
    subjectId = 'author';
    for (const body of [clash, blockBody()]) {
      await http.post(`${base}/drafts`).send(body).expect(201);
    }
    operation = 'tertiary.academic_period.publish';
    subjectId = 'publisher';
    await http.post(`${base}/versions`).send(clash).expect(409);
    await http.post(`${base}/versions`).send(blockBody()).expect(200);
    expect(db.semesters).toMatchObject([
      { id: original, start_date: new Date('2027-01-20') },
    ]);
    expect(db.links).toMatchObject([
      { semester_id: original, period_version: 2 },
    ]);
  } finally {
    await app.close();
  }
});

describe('FR-002 academic period versions (BP-BLUEPRINT-0504-001, US-88.2)', () => {
  let controller: TertiaryAcademicPeriodController;
  let state: State;

  beforeEach(async () => {
    state = {
      organizations: [{ id: SCHOOL, tenant_id: TENANT }],
      versions: [],
      audit: [],
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryAcademicPeriodController],
      providers: [
        UniversityAcademicPeriodService,
        UniversityAcademicPeriodReadService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryAcademicPeriodController);
  });

  const request = publisherRequest;

  const publish = (overrides: Record<string, unknown> = {}, req = request()) =>
    controller.createVersion(
      plainToInstance(CreateAcademicPeriodVersionDto, semesterBody(overrides)),
      req,
    );

  const publishBlock = (overrides: Record<string, unknown> = {}) =>
    controller.createVersion(
      plainToInstance(CreateAcademicPeriodVersionDto, blockBody(overrides)),
      request(),
    );

  const query = (on?: string, school = SCHOOL) =>
    plainToInstance(AcademicPeriodQueryDto, { organization_id: school, on });

  it('FR-002 publishes version 1 for the selected model with its timezone and intervals, and publishes no results', async () => {
    const result = await publish();

    expect(result).toEqual({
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
    });
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.academic_period.version_published',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('J094-AC3 a missing year releases the intent before claiming the draft', async () => {
    const db = buildPrisma(state);
    const read = jest
      .spyOn(db.tx.academic_years, 'findMany')
      .mockReturnValueOnce([]);
    const claim = jest.spyOn(db.tx.tertiary_period_drafts, 'updateMany');
    const module = await Test.createTestingModule({
      providers: [
        UniversityAcademicPeriodService,
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    const service = module.get(UniversityAcademicPeriodService);
    const run = () =>
      service.createVersion(
        {
          tenantId: TENANT,
          userId: 'publisher',
          roleRows: [],
          organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
          secondFactorVerified: true,
          sessionId: 'session-1',
        },
        plainToInstance(CreateAcademicPeriodVersionDto, semesterBody()),
      );
    await expect(run()).rejects.toMatchObject({ provenNoEffect: true });
    expect(claim).not.toHaveBeenCalled();
    read.mockRestore();
    await expect(run()).resolves.toMatchObject({ status: 'applied' });
    await expect(run()).resolves.toMatchObject({ status: 'replayed' });
    expect(state.versions).toHaveLength(1);
  });

  it('FR-002 replays the same intent without a second version', async () => {
    const first = await publish();
    const snapshot = JSON.stringify(state);

    const retry = await publish();

    expect(retry).toEqual({ ...first, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 keeps the semester version and switches to blocks from a later effective date', async () => {
    await publish();
    await publishBlock();

    expect(state.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(state.versions[0].model).toBe('semester');
    const before = await controller.effectiveOn(
      PERIOD,
      query('2026-12-01'),
      request(),
    );
    const after = await controller.effectiveOn(
      PERIOD,
      query('2027-02-01'),
      request(),
    );
    expect(before).toMatchObject({ version: 1, model: 'semester' });
    expect(after).toMatchObject({
      version: 2,
      model: 'block',
      effectiveFrom: '2027-01-15',
    });
    const history = await controller.listVersions(PERIOD, query(), request());
    expect(history.items.map((v) => v.model)).toEqual(['semester', 'block']);
  });

  it('FR-002 refuses a missing model with no default and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(publish({ model: undefined })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    await expect(publish({ model: undefined })).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_MODEL_NOT_SELECTED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses an invalid school timezone and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(publish({ timezone: 'Mars/Olympus' })).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_TIMEZONE_INVALID' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses a missing interval instead of inferring it', async () => {
    const snapshot = JSON.stringify(state);

    await expect(publish({ exam_end: undefined })).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_DATE_MISSING' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses intervals in an invalid order under the selected model', async () => {
    const snapshot = JSON.stringify(state);

    await expect(publish({ exam_end: '2026-12-13' })).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_INTERVAL_ORDER_INVALID' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses a mid-period break outside the term', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      publish({ mid_break_end: '2027-01-01' }),
    ).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_BREAK_OUTSIDE_TERM' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses a stale base version and preserves the prior version', async () => {
    await publish();
    const snapshot = JSON.stringify(state);

    await expect(publishBlock({ base_version: 0 })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(publishBlock({ base_version: 0 })).rejects.toMatchObject({
      response: { code: 'STALE_PERIOD_BASE' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses an effective date that is not after the prior version', async () => {
    await publish();
    const snapshot = JSON.stringify(state);

    await expect(
      publishBlock({ effective_from: '2026-09-01' }),
    ).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_INTERVAL_ORDER_INVALID' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 refuses a school outside the caller scope', async () => {
    const snapshot = JSON.stringify(state);

    await expect(publish({}, request('school-other'))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-002 reports no version for a date before the first effective date', async () => {
    await publish();

    await expect(
      controller.effectiveOn(PERIOD, query('2026-06-01'), request()),
    ).rejects.toBeInstanceOf(NotFoundException);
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
  let controller: TertiaryAcademicPeriodController;
  let state: State;

  beforeEach(async () => {
    state = {
      organizations: [{ id: SCHOOL, tenant_id: TENANT }],
      versions: [],
      audit: [],
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryAcademicPeriodController],
      providers: [
        UniversityAcademicPeriodService,
        UniversityAcademicPeriodReadService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryAcademicPeriodController);
  });

  it('US-88.2 switching from semesters to blocks keeps history, infers no dates and publishes no results', async () => {
    const req = publisherRequest();
    Object.assign(req.user!, { sessionId: 'session-1' });
    req.organizationScope = { tenantWide: false, organizationIds: [SCHOOL] };
    const first = await controller.createVersion(
      plainToInstance(CreateAcademicPeriodVersionDto, semesterBody()),
      req,
    );
    const switched = await controller.createVersion(
      plainToInstance(CreateAcademicPeriodVersionDto, blockBody()),
      req,
    );

    expect(first.calendar).toEqual({
      calendarPublished: true,
      resultsPublished: false,
    });
    expect(switched).toMatchObject({ version: 2, model: 'block' });
    expect(state.versions[0]).toMatchObject({ version: 1, model: 'semester' });
    expect(state.versions[1]).toMatchObject({
      version: 2,
      model: 'block',
      effective_from: new Date('2027-01-15T00:00:00Z'),
      mid_break_start: null,
      mid_break_end: null,
    });
    const blockWithoutDates = plainToInstance(
      CreateAcademicPeriodVersionDto,
      blockBody({
        intent_id: 'period-3',
        base_version: 2,
        start_date: undefined,
      }),
    );
    await expect(
      controller.createVersion(blockWithoutDates, req),
    ).rejects.toMatchObject({
      response: { code: 'ACADEMIC_PERIOD_DATE_MISSING' },
    });
    expect(state.versions).toHaveLength(2);
  });
});
