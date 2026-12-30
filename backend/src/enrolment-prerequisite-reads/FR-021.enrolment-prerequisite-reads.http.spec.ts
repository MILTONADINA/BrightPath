import {
  ExecutionContext,
  Global,
  INestApplication,
  Module,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import type { Row } from '../common/testing/in-memory-where';
import { EnrolmentCreateController } from '../enrolment-create/enrolment-create.controller';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
import { EnrolmentPolicyService } from '../enrolment-create/enrolment-policy.service';
import { EnrolmentPrerequisiteController } from '../enrolment-create/enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from '../enrolment-create/enrolment-prerequisite.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { EnrolmentPrerequisiteKindReadsController } from './enrolment-prerequisite-kind-reads.controller';
import { EnrolmentPrerequisiteKindReadsService } from './enrolment-prerequisite-kind-reads.service';
import { EnrolmentPrerequisiteReadsModule } from './enrolment-prerequisite-reads.module';
import { EnrolmentPrerequisiteRecordReadsController } from './enrolment-prerequisite-record-reads.controller';
import { EnrolmentPrerequisiteRecordReadsService } from './enrolment-prerequisite-record-reads.service';
import { SHAPE_NOW } from '../enrolment-create/enrolment-shape.spec-helper';
import {
  cohort,
  FOREIGN_HOLDER,
  FOREIGN_SCHOOL,
  fixtures,
  HOLDER,
  id,
  KINDS,
  learner,
  LEARNER,
  NO_GRANT,
  OTHER_LEARNER,
  OTHER_SCHOOL,
  OTHER_TENANT,
  policy,
  PRINCIPALS,
  record,
  SCHOOL,
  SIBLING_HOLDER,
  TENANT,
  TWO_SCHOOL_HOLDER,
} from './enrolment-prerequisite-reads.spec-helper';

/**
 * FR-021 (BP-ENROLMENT-CREATE-001): the two reads behind the enrolment form.
 * Real Nest routing, DTO pipe, school-capability guard, grant resolution, the
 * two read services and (for parity) the real write controllers and services.
 * Authentication is a fixture guard and storage is an in-memory double: this is
 * not database, provider or release-admission evidence.
 */
const RECORDS = '/api/v1/enrolment-prerequisites';
const PUBLISHED = '/api/v1/enrolment-prerequisite-policies/published-kinds';
const MEMBERSHIPS = '/api/v1/enrolment-memberships';

type World = ReturnType<typeof fixtures>;

let world: World;

const prismaProxy: object = new Proxy(
  {},
  { get: (_target, key) => Reflect.get(world.prisma, key) },
);

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: prismaProxy }],
  exports: [PrismaService],
})
class FixturePrismaModule {}

const authentication = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = String(req.headers?.authorization ?? '').replace(
      'Bearer ',
      '',
    );
    if (!PRINCIPALS[principal]) throw new UnauthorizedException();
    req.user = { sub: principal, tenant_id: PRINCIPALS[principal].tenant };
    return true;
  },
};

async function application(releaseGuard = false): Promise<INestApplication> {
  const gate = [
    // app.module's order: admission decides, the operation guard only denies.
    { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
    { provide: APP_GUARD, useClass: ReleaseOperationGuard },
    {
      provide: ReleaseDisableStateService,
      useValue: {
        isDisabled: () => Promise.resolve(false),
        isDisabledFresh: () => Promise.resolve(false),
      },
    },
    {
      provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
      useValue: RELEASE_CATALOGUE_ENTRIES,
    },
    {
      provide: ReleaseCatalogueAdmissionService,
      useValue: {
        admittedOperationIds: () => Promise.resolve(new Set<string>()),
      },
    },
    ReleaseCatalogueGateService,
  ];
  const moduleRef = await Test.createTestingModule({
    imports: [FixturePrismaModule, EnrolmentPrerequisiteReadsModule],
    controllers: [EnrolmentCreateController, EnrolmentPrerequisiteController],
    providers: [
      EnrolmentCreateService,
      EnrolmentPrerequisiteService,
      { provide: AuditService, useValue: { logAwait: jest.fn() } },
      ...(releaseGuard ? gate : []),
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(authentication)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

let app: INestApplication;
const savedRoot = process.env.ENCRYPTION_KEY;

beforeAll(async () => {
  // Test-only root for the LIST_CURSOR purpose key.
  process.env.ENCRYPTION_KEY = 'prerequisite-reads-spec-root-0123456789';
  world = fixtures();
  app = await application();
});
beforeEach(() => {
  world = fixtures();
});
afterAll(async () => {
  await app.close();
  if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = savedRoot;
});

const rows = () => world.store.tables.enrolment_prerequisite_records;
const policies = () =>
  world.store.tables.enrolment_prerequisite_policy_versions;

function get(path: string, query: object, as = HOLDER) {
  return request(app.getHttpServer())
    .get(path)
    .query(query)
    .set('Authorization', `Bearer ${as}`);
}

function post(path: string, body: object, as = HOLDER) {
  return request(app.getHttpServer())
    .post(path)
    .set('Authorization', `Bearer ${as}`)
    .send(body);
}

/** No school: the server derives it from the caller's grants (FR-004). */
const listQuery = { learner_id: LEARNER };

interface Page {
  data: Array<{ id: string }>;
  next_cursor: string | null;
  complete: boolean;
}

async function list(query: object = {}): Promise<Page> {
  const response = await get(RECORDS, { ...listQuery, ...query }).expect(200);
  const page: Page = response.body;
  return page;
}

/** One eligible pair plus one row that differs from them in ONE predicate. */
const ELIGIBLE = [record(101), record(102, { prerequisite_kind: KINDS[1] })];
const EXCLUDED: Array<[string, Row]> = [
  ['a consumed record', record(201, { consumed_at: new Date() })],
  ["another learner's record", record(202, { learner_id: OTHER_LEARNER })],
  ["another school's record", record(203, { organization_id: OTHER_SCHOOL })],
  ["another tenant's record", record(204, { tenant_id: OTHER_TENANT })],
  [
    'a kind the published policy does not name',
    record(205, { prerequisite_kind: 'TRANSFER_LETTER' }),
  ],
];

describe('AC1: only the learner’s unused authorized records at the school', () => {
  it('lists exactly the unused records, as the authorize operation shapes them', async () => {
    rows().push(...ELIGIBLE.map((row) => ({ ...row })));
    const response = await get(RECORDS, listQuery).expect(200);
    expect(response.body).toEqual({
      data: ELIGIBLE.map((row) => ({
        id: row.id,
        organization_id: SCHOOL,
        learner_id: LEARNER,
        prerequisite_kind: row.prerequisite_kind,
        authorized_at: SHAPE_NOW.toISOString(),
        consumed: false,
      })),
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
      complete: true,
    });
  });

  it.each(EXCLUDED)('does not list %s', async (_name, excluded) => {
    rows().push({ ...ELIGIBLE[0] }, { ...excluded });
    const page = await list();
    expect(page.data.map((row) => row.id)).toEqual([ELIGIBLE[0].id]);
  });

  it('does not list an undecided-application kind even when the policy names it (FR-022)', async () => {
    policies()[0].configuration = {
      prerequisite_kinds: [...KINDS, 'APPLICATION_SCORE'],
    };
    rows().push(
      { ...ELIGIBLE[0] },
      record(206, { prerequisite_kind: 'APPLICATION_SCORE' }),
    );
    const page = await list();
    expect(page.data.map((row) => row.id)).toEqual([ELIGIBLE[0].id]);
  });

  it('answers an empty page for a learner with no record', async () => {
    await expect(list()).resolves.toEqual({
      data: [],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
      complete: true,
    });
  });
});

describe('AC2: refused exactly as the writes refuse', () => {
  const writeBody = {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    prerequisite_kind: KINDS[0],
    intent_id: id(900),
  };
  it('refuses a caller without the capability on both reads with the write’s answer', async () => {
    rows().push({ ...ELIGIBLE[0] });
    const write = await post(RECORDS, writeBody, NO_GRANT).expect(403);
    for (const response of [
      await get(RECORDS, listQuery, NO_GRANT),
      await get(PUBLISHED, {}, NO_GRANT),
    ]) {
      expect(response.status).toBe(write.status);
      expect(response.body).toEqual(write.body);
    }
    expect(world.findMany).not.toHaveBeenCalled();
  });

  const otherSchoolHolders: Array<[string, string, string, string]> = [
    ['a sibling school', SIBLING_HOLDER, TENANT, OTHER_SCHOOL],
    ['another tenant', FOREIGN_HOLDER, OTHER_TENANT, FOREIGN_SCHOOL],
  ];

  it.each(otherSchoolHolders)(
    'gives a holder at %s nothing of this school on either read',
    async (_name, principal, tenant, school) => {
      rows().push({ ...ELIGIBLE[0] });
      // Its own school has published nothing: a refusal, not this school's data.
      for (const response of [
        await get(RECORDS, listQuery, principal),
        await get(PUBLISHED, {}, principal),
      ]) {
        expect(response.status).toBe(409);
        expect(response.body.code).toBe(
          'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
        );
      }
      policies().push(
        policy({
          id: id(23),
          tenant_id: tenant,
          organization_id: school,
          configuration: { prerequisite_kinds: ['THEIR_KIND'] },
        }),
      );
      const list = await get(RECORDS, listQuery, principal).expect(404);
      expect(list.body.message).toBe('Learner not found at this school');
      const kinds = await get(PUBLISHED, {}, principal).expect(200);
      expect(kinds.body).toEqual({
        organization_id: school,
        policy_version_id: id(23),
        prerequisite_kinds: ['THEIR_KIND'],
      });
      expect(world.findMany).not.toHaveBeenCalled();
    },
  );

  it.each([RECORDS, PUBLISHED])(
    'refuses an unauthenticated caller on %s',
    async (path) => {
      await request(app.getHttpServer())
        .get(path)
        .query(path === RECORDS ? listQuery : {})
        .expect(401);
    },
  );

  it.each([RECORDS, PUBLISHED])(
    'refuses a supplied foreign tenant on %s',
    async (path) => {
      const response = await get(path, {
        ...(path === RECORDS ? listQuery : {}),
        tenant_id: OTHER_TENANT,
      }).expect(403);
      expect(response.body.message).toBe('Tenant context mismatch');
    },
  );

  it.each([
    ['is at another school', { organization_id: OTHER_SCHOOL }],
    ['is in another tenant', { tenant_id: OTHER_TENANT }],
    ['is soft-deleted', { deleted_at: new Date() }],
  ])('answers the write’s 404 when the learner %s', async (_name, change) => {
    rows().push({ ...ELIGIBLE[0] });
    Object.assign(world.store.tables.students[0], change);
    const write = await post(RECORDS, writeBody).expect(404);
    const read = await get(RECORDS, listQuery).expect(404);
    expect(read.body).toEqual(write.body);
  });

  // The guard already refuses a caller with no grant over HTTP; the services
  // also check, as the write services do, so a service caller cannot skip it.
  it('the services refuse a caller without the capability as the write services do', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [FixturePrismaModule, EnrolmentPrerequisiteReadsModule],
      providers: [
        EnrolmentPolicyService,
        EnrolmentPrerequisiteService,
        { provide: AuditService, useValue: { logAwait: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authentication)
      .compile();
    const refusal = (write: Promise<unknown>) =>
      write.then(
        () => 'accepted',
        (error: Error) => error.message,
      );
    const authorize = await refusal(
      moduleRef
        .get(EnrolmentPrerequisiteService)
        .authorize(TENANT, NO_GRANT, writeBody),
    );
    const draft = await refusal(
      moduleRef.get(EnrolmentPolicyService).draft(TENANT, NO_GRANT, {
        organization_id: SCHOOL,
        prerequisite_kinds: KINDS,
        intent_id: id(901),
      }),
    );
    expect([authorize, draft]).not.toContain('accepted');
    await expect(
      moduleRef
        .get(EnrolmentPrerequisiteRecordReadsService)
        .list(TENANT, NO_GRANT, listQuery),
    ).rejects.toThrow(authorize);
    await expect(
      moduleRef
        .get(EnrolmentPrerequisiteKindReadsService)
        .published(TENANT, NO_GRANT),
    ).rejects.toThrow(draft);
    expect(world.findMany).not.toHaveBeenCalled();
    await moduleRef.close();
  });
});

describe('FR-004: the school is derived from the grant, never named', () => {
  const reads: Array<[string, object]> = [
    [RECORDS, listQuery],
    [PUBLISHED, {}],
  ];

  it.each(reads)(
    'refuses organization_id on %s even when it is the caller’s own school',
    async (path, query) => {
      rows().push({ ...ELIGIBLE[0] });
      const response = await get(path, {
        ...query,
        organization_id: SCHOOL,
      }).expect(400);
      expect(response.body.code).toBe('VALIDATION.FIELD.AUTHORITY_REJECTED');
      expect(world.findMany).not.toHaveBeenCalled();
    },
  );

  it.each(reads)(
    'refuses another school’s organization_id on %s before any read',
    async (path, query) => {
      rows().push({ ...ELIGIBLE[0] });
      const response = await get(path, {
        ...query,
        organization_id: OTHER_SCHOOL,
      }).expect(404);
      expect(response.body.message).toBe('School not found');
      expect(world.findMany).not.toHaveBeenCalled();
    },
  );

  it.each(reads)(
    'refuses a holder of two schools on %s rather than choosing one',
    async (path, query) => {
      rows().push({ ...ELIGIBLE[0] });
      const response = await get(path, query, TWO_SCHOOL_HOLDER).expect(422);
      expect(response.body.code).toBe('ENROLMENT_SCHOOL_AMBIGUOUS');
      expect(response.body.data).toBeUndefined();
      expect(response.body.prerequisite_kinds).toBeUndefined();
      // Naming one of its own schools is not a way to choose.
      await get(
        path,
        { ...query, organization_id: SCHOOL },
        TWO_SCHOOL_HOLDER,
      ).expect(400);
      expect(world.findMany).not.toHaveBeenCalled();
    },
  );
});

describe('AC3: the list and the create operation agree', () => {
  /** A create for one record in its own cohort, so no duplicate rule applies. */
  function create(recordId: string, n: number) {
    world.store.tables.academic_cohort_versions.push(cohort(n));
    return post(MEMBERSHIPS, {
      organization_id: SCHOOL,
      learner_id: LEARNER,
      cohort_version_id: id(n),
      effective_from: '2026-01-02',
      prerequisite_record_id: recordId,
      intent_id: id(n + 100),
    });
  }

  function seedAll() {
    policies()[0].configuration = {
      prerequisite_kinds: [...KINDS, 'APPLICATION_SCORE'],
    };
    const excluded = [
      ...EXCLUDED.map(([, row]) => row),
      record(206, { prerequisite_kind: 'APPLICATION_SCORE' }),
    ];
    rows().push(...[...ELIGIBLE, ...excluded].map((row) => ({ ...row })));
    return excluded;
  }

  it('create accepts every listed record and refuses every record left out', async () => {
    const excluded = seedAll();
    const listed = (await list()).data.map((row) => row.id);
    expect(listed).toHaveLength(ELIGIBLE.length);

    let n = 300;
    for (const row of excluded) {
      const refused = await create(String(row.id), (n += 1));
      expect([409, 422]).toContain(refused.status);
    }
    expect(world.store.tables.enrolment_memberships).toHaveLength(0);
    for (const recordId of listed) {
      await create(recordId, (n += 1)).expect(201);
    }
    expect(world.store.tables.enrolment_memberships).toHaveLength(
      listed.length,
    );
    await expect(list()).resolves.toMatchObject({ data: [] });
  });

  it.each([
    [
      'the school has no published policy',
      () => (policies()[0].status = 'draft'),
    ],
    [
      'the learner’s status permits no membership',
      () =>
        (world.store.tables.students[0] = learner(LEARNER, {
          current_status: 'withdrawn',
        })),
    ],
  ])(
    'when %s the list gives create’s own refusal, never an empty page',
    async (_name, arrange) => {
      rows().push({ ...ELIGIBLE[0] });
      arrange();
      const refused = await create(String(ELIGIBLE[0].id), 400).expect(409);
      const read = await get(RECORDS, listQuery).expect(409);
      expect(read.body).toEqual(refused.body);
    },
  );

  it.each([
    ['the learner holds such a record', true],
    ['the learner holds no record', false],
  ])(
    'when no published kind is a decision and %s, the list refuses as create does, never an empty page (FR-022)',
    async (_name, holdsRecord) => {
      policies()[0].configuration = {
        prerequisite_kinds: ['APPLICATION_SCORE', 'PENDING_REVIEW'],
      };
      const undecided = record(207, { prerequisite_kind: 'APPLICATION_SCORE' });
      rows().push({ ...undecided });
      const refused = await create(String(undecided.id), 401).expect(422);
      if (!holdsRecord) rows().splice(0);
      const read = await get(RECORDS, listQuery).expect(422);
      expect(read.body).toEqual(refused.body);
      expect(read.body.code).toBe('ENROLMENT_APPLICATION_DECISION_REQUIRED');
      expect(world.findMany).not.toHaveBeenCalled();
    },
  );
});

describe('AC4: the published prerequisite kinds only', () => {
  const kinds = () => get(PUBLISHED, {});

  it('returns the published version, never a draft or superseded one', async () => {
    policies().unshift(
      policy({
        id: id(21),
        status: 'superseded',
        configuration: { prerequisite_kinds: ['OLD_KIND'] },
      }),
      policy({
        id: id(22),
        status: 'draft',
        configuration: { prerequisite_kinds: ['DRAFT_KIND'] },
      }),
    );
    const response = await kinds().expect(200);
    expect(response.body).toEqual({
      organization_id: SCHOOL,
      policy_version_id: id(20),
      prerequisite_kinds: KINDS,
    });
  });

  it.each([
    ['there is only a draft', () => (policies()[0].status = 'draft')],
    ['there is no version', () => policies().splice(0)],
    [
      'only another school has published',
      () => (policies()[0].organization_id = OTHER_SCHOOL),
    ],
    [
      'only another tenant has published',
      () => (policies()[0].tenant_id = OTHER_TENANT),
    ],
  ])('answers the not-configured refusal when %s', async (_name, arrange) => {
    arrange();
    const response = await kinds().expect(409);
    expect(response.body.code).toBe('ENROLMENT_PREREQUISITE_NOT_CONFIGURED');
    expect(response.body.prerequisite_kinds).toBeUndefined();
  });
});

describe('AC5: bounded, stably paged, wired and not admitted', () => {
  const seed = (count: number) => {
    for (let n = count; n >= 1; n -= 1) rows().push(record(1000 + n));
  };
  const ids = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => id(1000 + from + i));

  it('pages in id order without repeating or skipping when a returned record is consumed', async () => {
    seed(5);
    const first = await list({ limit: 2 });
    expect(first.data.map((row) => row.id)).toEqual(ids(1, 2));
    expect(first.complete).toBe(false);
    for (const row of rows()) {
      if (row.id === id(1002)) row.consumed_at = new Date();
    }
    const second = await list({ limit: 2, cursor: first.next_cursor });
    expect(second.data.map((row) => row.id)).toEqual(ids(3, 4));
    const third = await list({ limit: 2, cursor: second.next_cursor });
    expect(third.data.map((row) => row.id)).toEqual(ids(5, 5));
    expect(third).toMatchObject({ next_cursor: null, complete: true });
  });

  it('returns 25 by default and at most 100', async () => {
    seed(130);
    expect((await list()).data).toHaveLength(25);
    expect((await list({ limit: 100 })).data).toHaveLength(100);
    expect(world.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 101 }),
    );
  });

  it.each([0, 101, 'ten'])('refuses limit=%s', async (limit) => {
    await get(RECORDS, { ...listQuery, limit }).expect(400);
  });

  it('refuses a list without learner_id', async () => {
    await get(RECORDS, {}).expect(400);
  });

  it('answers the kinds read with an empty query', async () => {
    const response = await get(PUBLISHED, {}).expect(200);
    expect(response.body.organization_id).toBe(SCHOOL);
  });

  it('refuses any query key on the kinds read (feature 53 FR-002)', async () => {
    const response = await get(PUBLISHED, { anything: '1' }).expect(400);
    expect(response.body.code).toBe('VALIDATION.FIELD.UNKNOWN');
  });

  it('binds the cursor to the learner it was minted for and refuses an edited one', async () => {
    seed(3);
    const { next_cursor: cursor } = await list({ limit: 1 });
    for (const bad of [
      { learner_id: OTHER_LEARNER, cursor },
      { cursor: `${String(cursor).slice(0, -2)}AA` },
    ]) {
      const response = await get(RECORDS, { ...listQuery, ...bad }).expect(400);
      expect(response.body.code).toBe('PAGE.CURSOR.INVALID');
    }
  });

  const invalidCursor = async (query: object, as: string) => {
    const response = await get(RECORDS, query, as).expect(400);
    expect(response.body.code).toBe('PAGE.CURSOR.INVALID');
  };

  it('binds the cursor to the school it was minted for', async () => {
    seed(3);
    const { next_cursor: cursor } = await list({ limit: 1 });
    // Same tenant and learner id; only the school of the caller's grant differs.
    await invalidCursor({ ...listQuery, cursor }, SIBLING_HOLDER);
  });

  it('binds the cursor to the tenant it was minted for', async () => {
    seed(3);
    const { next_cursor: cursor } = await list({ limit: 1 });
    // No two tenants share a school id; the grant and school rows are answered
    // for the other tenant too, so only the request's tenant differs.
    world.prisma.access_grants.findMany = () =>
      Promise.resolve([
        {
          id: 'grant-other-tenant',
          organization_id: SCHOOL,
          role: 'school_administrator',
        },
      ]);
    world.prisma.organizations.findMany = () =>
      Promise.resolve([
        { id: SCHOOL, type: 'school', is_active: true, archived_at: null },
      ]);
    // Without a cursor the request passes the scope check and reaches the policy.
    await get(RECORDS, listQuery, FOREIGN_HOLDER).expect(409);
    await invalidCursor({ ...listQuery, cursor }, FOREIGN_HOLDER);
  });

  it('the testing module resolves both controllers from the new module', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [FixturePrismaModule, EnrolmentPrerequisiteReadsModule],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authentication)
      .compile();
    expect(
      moduleRef.get(EnrolmentPrerequisiteRecordReadsController),
    ).toBeInstanceOf(EnrolmentPrerequisiteRecordReadsController);
    expect(
      moduleRef.get(EnrolmentPrerequisiteKindReadsController),
    ).toBeInstanceOf(EnrolmentPrerequisiteKindReadsController);
    await moduleRef.close();
  });

  describe('in a release runtime', () => {
    const saved = { ...process.env };
    let gated: INestApplication;
    beforeAll(async () => {
      gated = await application(true);
    });
    afterAll(async () => gated.close());
    afterEach(() => {
      process.env = { ...saved };
    });

    it.each([
      [RECORDS, listQuery],
      [PUBLISHED, {}],
    ])(
      'refuses %s before any read when no release authority admits it',
      async (path, query) => {
        process.env.NODE_ENV = 'production';
        const response = await request(gated.getHttpServer())
          .get(path)
          .query(query)
          .set('Authorization', `Bearer ${HOLDER}`)
          .expect(503);
        expect(response.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
        expect(world.findMany).not.toHaveBeenCalled();
      },
    );
  });
});
