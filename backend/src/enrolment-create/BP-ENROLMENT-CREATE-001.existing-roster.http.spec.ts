// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { academicSession } from '../academic-publication/academic-factor.spec-helper';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import type { CreateEnrolmentPrerequisiteDto } from './dto/create-enrolment-prerequisite.dto';
import type {
  EnrolmentMembershipView,
  EnrolmentPrerequisiteRecordView,
} from './dto/enrolment-response.dto';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { openPeriodSeed } from './enrolment-period.spec-helper';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { enrolmentShapeTx, SHAPE_NOW } from './enrolment-shape.spec-helper';

/**
 * Roadmap 11 / owed item 3c / BP-ENROLMENT-CREATE-AC-001, HTTP leg only.
 * Real Nest/Express routing, controllers, DTO pipe, school-capability guard,
 * grant resolution and enrolment services. Authentication is a fixture guard;
 * Prisma delegates/transactions and audit persistence are storage doubles.
 * enrolmentShapeTx has no rollback, database constraints or actual SQL locks.
 * Sequential replay is NOT PostgreSQL concurrency or AppModule/release proof.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '12121212-1212-4212-8212-121212121212';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '23232323-2323-4232-8232-232323232323';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const POLICY = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const RECORD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const MEMBERSHIP_INTENT = '99999999-9999-4999-8999-999999999999';
const SECOND_INTENT = '98989898-9898-4898-8898-989898989898';
const PREREQUISITE_INTENT = '97979797-9797-4797-8797-979797979797';
const AUTHORIZATION = 'Bearer existing-roster-http-fixture';
const MEMBERSHIPS = '/api/v1/enrolment-memberships';
const PREREQUISITES = '/api/v1/enrolment-prerequisites';

type Row = Record<string, unknown>;

function seeded() {
  return enrolmentShapeTx({
    ...openPeriodSeed(TENANT, SCHOOL, CALENDAR),
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
        current_status: 'active',
      },
    ],
    enrolment_prerequisite_policy_versions: [
      {
        id: POLICY,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
        configuration: { prerequisite_kinds: ['EXISTING_ROSTER'] },
      },
    ],
    academic_cohort_versions: [
      {
        id: COHORT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
        calendar_version_id: CALENDAR,
      },
    ],
    enrolment_prerequisite_records: [],
    enrolment_memberships: [],
  });
}

function prerequisiteBody(): CreateEnrolmentPrerequisiteDto {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    prerequisite_kind: 'EXISTING_ROSTER',
    intent_id: PREREQUISITE_INTENT,
  };
}

function membershipBody(recordId = RECORD): CreateEnrolmentMembershipDto {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    cohort_version_id: COHORT,
    effective_from: '2026-01-02',
    prerequisite_record_id: recordId,
    intent_id: MEMBERSHIP_INTENT,
  };
}

describe('BP-ENROLMENT-CREATE-AC-001 existing-roster HTTP/controller boundary', () => {
  let app: INestApplication;
  let store: ReturnType<typeof seeded>;
  let grantsEnabled: boolean;
  const transaction = jest.fn();
  const auditWrite = jest.fn().mockResolvedValue(undefined);

  beforeAll(async () => {
    // Canned grant/revocation reads, not a database or provider authentication.
    // The real resolver expands this legitimate school-administrator grant.
    const prisma = {
      $transaction: transaction,
      // A refused create re-reads its intent outside the transaction (FR-023).
      enrolment_memberships: {
        findFirst: (args: { where?: Row }) =>
          store.tx.enrolment_memberships.findFirst(args),
      },
      access_grants: {
        findMany: jest.fn(({ where }: { where: Row }) => {
          expect(where).toMatchObject({
            tenant_id: TENANT,
            principal_id: ACTOR,
            scope_kind: 'SCHOOL',
            status: 'ACTIVE',
          });
          return Promise.resolve(
            grantsEnabled
              ? [
                  {
                    id: 'grant-fixture',
                    organization_id: SCHOOL,
                    role: 'school_administrator',
                  },
                ]
              : [],
          );
        }),
      },
      access_grant_revocations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      organizations: {
        findMany: jest.fn(
          ({ where }: { where: { tenant_id: string; id: { in: string[] } } }) =>
            Promise.resolve(
              [SCHOOL, OTHER_SCHOOL]
                .filter(
                  (id) =>
                    where.tenant_id === TENANT && where.id.in.includes(id),
                )
                .map((id) => ({
                  id,
                  type: 'school',
                  is_active: true,
                  archived_at: null,
                })),
            ),
        ),
      },
      schools: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [EnrolmentCreateController, EnrolmentPrerequisiteController],
      providers: [
        EnrolmentCreateService,
        EnrolmentPrerequisiteService,
        SchoolCapabilityGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { logAwait: auditWrite } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          if (req.headers?.authorization !== AUTHORIZATION) {
            throw new UnauthorizedException();
          }
          academicSession(req, ACTOR, TENANT);
          req.user = { sub: ACTOR, tenant_id: TENANT };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  beforeEach(() => {
    store = seeded();
    grantsEnabled = true;
    transaction
      .mockReset()
      .mockImplementation((work: (tx: typeof store.tx) => Promise<unknown>) =>
        work(store.tx),
      );
    auditWrite.mockClear();
  });

  afterAll(async () => app.close());

  function post(path: string, body: object) {
    return request(app.getHttpServer())
      .post(path)
      .set('Authorization', AUTHORIZATION)
      .send(body);
  }

  async function authorize() {
    const response = await post(PREREQUISITES, prerequisiteBody()).expect(201);
    const body: EnrolmentPrerequisiteRecordView = response.body;
    expect(body).toEqual({
      id: expect.any(String),
      organization_id: SCHOOL,
      learner_id: LEARNER,
      prerequisite_kind: 'EXISTING_ROSTER',
      authorized_at: SHAPE_NOW.toISOString(),
      consumed: false,
    });
    return body;
  }

  function expectNoEffect(before: typeof store.tables, auditCalls: number) {
    expect(store.tables).toEqual(before);
    expect(auditWrite).toHaveBeenCalledTimes(auditCalls);
  }

  it.each(['active', 'admitted', 'enrolled'])(
    'authorizes EXISTING_ROSTER then creates exactly one membership for a same-school %s learner',
    async (status) => {
      store.tables.students[0].current_status = status;
      const learnersBefore = structuredClone(store.tables.students);
      const prerequisite = await authorize();
      const response = await post(
        MEMBERSHIPS,
        membershipBody(prerequisite.id),
      ).expect(201);
      const membership: EnrolmentMembershipView = response.body;
      expect(membership).toEqual({
        id: expect.any(String),
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        calendar_version_id: CALENDAR,
        effective_from: '2026-01-02',
        status: 'active',
        prerequisite_record_id: prerequisite.id,
        intent_id: MEMBERSHIP_INTENT,
        created_at: SHAPE_NOW.toISOString(),
      });
      expect(store.tables.enrolment_memberships).toHaveLength(1);
      expect(store.tables.enrolment_memberships[0]).toMatchObject({
        id: membership.id,
        tenant_id: TENANT,
        created_by: ACTOR,
      });
      expect(store.tables.enrolment_prerequisite_records).toHaveLength(1);
      expect(store.tables.enrolment_prerequisite_records[0]).toMatchObject({
        id: prerequisite.id,
        tenant_id: TENANT,
        authorized_by: ACTOR,
        consumed_at: expect.any(Date),
        consumed_by_membership_id: membership.id,
      });
      expect(store.tables.students).toEqual(learnersBefore);
      expect(auditWrite).toHaveBeenCalledTimes(1);
      expect(auditWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          resourceId: prerequisite.id,
          schoolId: SCHOOL,
        }),
        { tx: store.tx },
      );
    },
  );

  it('replays prerequisite and membership intents without another record, membership, consumption or audit effect', async () => {
    const first = await authorize();
    const beforePrerequisiteReplay = structuredClone(store.tables);
    const prerequisiteReplay = await authorize();
    expect(prerequisiteReplay).toEqual(first);
    expectNoEffect(beforePrerequisiteReplay, 1);

    const dto = membershipBody(first.id);
    const membership = await post(MEMBERSHIPS, dto).expect(201);
    const beforeMembershipReplay = structuredClone(store.tables);
    const replay = await post(MEMBERSHIPS, dto).expect(201);
    expect(replay.body).toEqual(membership.body);
    expect(store.tables.enrolment_memberships).toHaveLength(1);
    expect(store.tables.enrolment_prerequisite_records).toHaveLength(1);
    expectNoEffect(beforeMembershipReplay, 1);
  });

  it('refuses changed membership content under the same intent with ENROLMENT_INTENT_REUSED and no effect', async () => {
    const prerequisite = await authorize();
    const dto = membershipBody(prerequisite.id);
    await post(MEMBERSHIPS, dto).expect(201);
    const before = structuredClone(store.tables);
    const response = await post(MEMBERSHIPS, {
      ...dto,
      effective_from: '2026-01-03',
    }).expect(409);
    expect(response.body).toMatchObject({ code: 'ENROLMENT_INTENT_REUSED' });
    expectNoEffect(before, 1);
  });

  it('refuses changed prerequisite content under the same intent without another record or audit effect', async () => {
    await authorize();
    const before = structuredClone(store.tables);
    const response = await post(PREREQUISITES, {
      ...prerequisiteBody(),
      prerequisite_kind: 'ACCEPTED_OFFER',
    }).expect(409);
    expect(response.body).toMatchObject({ code: 'ENROLMENT_INTENT_REUSED' });
    expectNoEffect(before, 1);
  });

  it('refuses a well-formed but absent prerequisite without a membership or audit effect', async () => {
    const before = structuredClone(store.tables);
    const response = await post(MEMBERSHIPS, membershipBody()).expect(409);
    expect(response.body).toMatchObject({
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
    });
    expectNoEffect(before, 0);
  });

  it('refuses a second intent using the consumed roster prerequisite with the existing refusal code and no effect', async () => {
    const prerequisite = await authorize();
    const dto = membershipBody(prerequisite.id);
    await post(MEMBERSHIPS, dto).expect(201);
    const before = structuredClone(store.tables);
    const response = await post(MEMBERSHIPS, {
      ...dto,
      intent_id: SECOND_INTENT,
    }).expect(409);
    expect(response.body).toMatchObject({
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
    });
    expectNoEffect(before, 1);
  });

  it.each([
    {
      name: 'withdrawn learner',
      table: 'students',
      change: { current_status: 'withdrawn' },
      status: 409,
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
    },
    {
      name: 'learner now at another school',
      table: 'students',
      change: { organization_id: OTHER_SCHOOL },
      status: 404,
      message: 'Learner not found at this school',
    },
    {
      name: 'learner now in another tenant',
      table: 'students',
      change: { tenant_id: OTHER_TENANT },
      status: 404,
      message: 'Learner not found at this school',
    },
    {
      name: 'soft-deleted learner',
      table: 'students',
      change: { deleted_at: SHAPE_NOW },
      status: 404,
      message: 'Learner not found at this school',
    },
    {
      name: 'unpublished policy',
      table: 'enrolment_prerequisite_policy_versions',
      change: { status: 'draft' },
      status: 409,
      code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
    },
    {
      name: 'policy no longer authorizes EXISTING_ROSTER',
      table: 'enrolment_prerequisite_policy_versions',
      change: { configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] } },
      status: 409,
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
    },
    {
      name: 'cohort now at another school',
      table: 'academic_cohort_versions',
      change: { organization_id: OTHER_SCHOOL },
      status: 404,
      message: 'Cohort version not found at this school',
    },
    {
      name: 'superseded cohort',
      table: 'academic_cohort_versions',
      change: { status: 'superseded' },
      status: 409,
      code: 'ENROLMENT_COHORT_NOT_CURRENT',
    },
    {
      name: 'ended period',
      table: 'academic_years',
      change: { end_date: new Date('2000-01-01') },
      status: 409,
      code: 'ENROLMENT_PERIOD_NOT_OPEN',
    },
    {
      name: 'archived period',
      table: 'academic_years',
      change: { status: 'archived' },
      status: 409,
      code: 'ENROLMENT_PERIOD_NOT_OPEN',
    },
  ])(
    'refuses $name after authorization without membership or prerequisite consumption',
    async ({ table, change, status, code, message }) => {
      const prerequisite = await authorize();
      Object.assign(store.tables[table][0], change);
      const before = structuredClone(store.tables);
      const response = await post(
        MEMBERSHIPS,
        membershipBody(prerequisite.id),
      ).expect(status);
      expect(response.body).toMatchObject(code ? { code } : { message });
      expect(store.tables.enrolment_memberships).toHaveLength(0);
      expect(
        store.tables.enrolment_prerequisite_records[0].consumed_at,
      ).toBeNull();
      expectNoEffect(before, 1);
    },
  );

  it('refuses authorization under an unpublished policy without creating a prerequisite or an audit effect', async () => {
    store.tables.enrolment_prerequisite_policy_versions[0].status = 'draft';
    const before = structuredClone(store.tables);
    const response = await post(PREREQUISITES, prerequisiteBody()).expect(409);
    expect(response.body).toMatchObject({
      code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
    });
    expectNoEffect(before, 0);
  });

  it.each([
    {
      name: 'malformed prerequisite intent',
      path: PREREQUISITES,
      body: { ...prerequisiteBody(), intent_id: 'not-a-uuid' },
      field: 'intent_id',
      code: 'VALIDATION.FIELD_INVALID',
    },
    {
      name: 'malformed membership learner',
      path: MEMBERSHIPS,
      body: { ...membershipBody(), learner_id: 'not-a-uuid' },
      field: 'learner_id',
      code: 'VALIDATION.FIELD_INVALID',
    },
    {
      name: 'timestamp instead of date-only membership date',
      path: MEMBERSHIPS,
      body: { ...membershipBody(), effective_from: '2026-01-02T00:00:00.000Z' },
      field: 'effective_from',
      code: 'VALIDATION.FIELD_INVALID',
    },
    {
      name: 'body-supplied actor',
      path: MEMBERSHIPS,
      body: { ...membershipBody(), created_by: ACTOR },
      field: 'created_by',
      code: 'VALIDATION.FIELD.AUTHORITY_REJECTED',
    },
    {
      name: 'unknown prerequisite field',
      path: PREREQUISITES,
      body: { ...prerequisiteBody(), extra_field: 'not-accepted' },
      field: 'extra_field',
      code: 'VALIDATION.FIELD.UNKNOWN',
    },
  ])(
    'rejects $name at the real DTO pipe before any transaction',
    async ({ path, body, field, code }) => {
      const before = structuredClone(store.tables);
      const response = await post(path, body).expect(400);
      expect(response.body).toMatchObject({
        code,
        details: {
          fields: expect.arrayContaining([
            expect.objectContaining({ path: field, code }),
          ]),
        },
      });
      expect(transaction).not.toHaveBeenCalled();
      expectNoEffect(before, 0);
    },
  );

  it.each([PREREQUISITES, MEMBERSHIPS])(
    'refuses an unauthenticated request to %s before any effect (fixture authentication only)',
    async (path) => {
      const before = structuredClone(store.tables);
      await request(app.getHttpServer())
        .post(path)
        .send(path === PREREQUISITES ? prerequisiteBody() : membershipBody())
        .expect(401);
      expect(transaction).not.toHaveBeenCalled();
      expectNoEffect(before, 0);
    },
  );

  it.each([PREREQUISITES, MEMBERSHIPS])(
    'refuses a principal without a current capability grant at %s before any effect',
    async (path) => {
      grantsEnabled = false;
      const before = structuredClone(store.tables);
      await post(
        path,
        path === PREREQUISITES ? prerequisiteBody() : membershipBody(),
      ).expect(403);
      expect(transaction).not.toHaveBeenCalled();
      expectNoEffect(before, 0);
    },
  );

  it('refuses a body-supplied foreign tenant at the real school guard before any transaction', async () => {
    const before = structuredClone(store.tables);
    const response = await post(MEMBERSHIPS, {
      ...membershipBody(),
      tenant_id: OTHER_TENANT,
    }).expect(403);
    expect(response.body).toMatchObject({ message: 'Tenant context mismatch' });
    expect(transaction).not.toHaveBeenCalled();
    expectNoEffect(before, 0);
  });

  it.each([PREREQUISITES, MEMBERSHIPS])(
    'refuses an ungranted sibling-school target at %s before any transaction',
    async (path) => {
      const before = structuredClone(store.tables);
      const body =
        path === PREREQUISITES ? prerequisiteBody() : membershipBody();
      await post(path, { ...body, organization_id: OTHER_SCHOOL }).expect(404);
      expect(transaction).not.toHaveBeenCalled();
      expectNoEffect(before, 0);
    },
  );
});
