// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { academicSession } from '../academic-publication/academic-factor.spec-helper';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';
import { openPeriodSeed } from './enrolment-period.spec-helper';

jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([
      { organizationId: '00000000-0000-4000-8000-000000000002' },
    ]),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL = '00000000-0000-4000-8000-000000000002';
const ACTOR = '00000000-0000-4000-8000-000000000003';
const LEARNER = '00000000-0000-4000-8000-000000000004';
const COHORT = '00000000-0000-4000-8000-000000000005';
const CALENDAR = '00000000-0000-4000-8000-000000000006';

type CacheRow = { key: string; response: unknown; expires_at: Date };
function responseCache() {
  const rows = new Map<string, CacheRow>();
  return {
    create: async ({ data }: { data: CacheRow }) => {
      if (rows.has(data.key))
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      rows.set(data.key, { ...data });
      return data;
    },
    findFirst: async ({ where }: { where: { key: string } }) =>
      rows.get(where.key) ?? null,
    update: async ({
      where,
      data,
    }: {
      where: { key: string };
      data: Partial<CacheRow>;
    }) => {
      const row = rows.get(where.key);
      if (!row) throw new Error('missing reservation');
      Object.assign(row, data);
      return row;
    },
  };
}

/** Real HTTP controllers, domain services, locking helper and global interceptor;
 * only persistence, audit delivery and authenticated grant discovery are fixtures.
 * This is diagnostic regression evidence, not the canonical DB/backend battery.
 */
describe('BP-ENROLMENT-CREATE-001 HTTP replay versus durable domain-intent read-back', () => {
  let app: INestApplication;
  let authorize: jest.SpyInstance;
  let create: jest.SpyInstance;
  let tables: Record<string, Record<string, unknown>[]>;

  beforeEach(async () => {
    const store = enrolmentShapeTx({
      ...openPeriodSeed(TENANT, SCHOOL, CALENDAR),
      enrolment_prerequisite_policy_versions: [
        {
          id: 'policy',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
          configuration: { prerequisite_kinds: ['EXISTING_LEARNER_RECORD'] },
        },
      ],
      students: [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
          current_status: 'active',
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
    });
    tables = store.tables;
    const moduleRef = await Test.createTestingModule({
      controllers: [EnrolmentPrerequisiteController, EnrolmentCreateController],
      providers: [
        EnrolmentPrerequisiteService,
        EnrolmentCreateService,
        IdempotencyInterceptor,
        {
          provide: PrismaService,
          useValue: {
            $transaction: async (work: (tx: typeof store.tx) => unknown) =>
              work(store.tx),
            idempotency_keys: responseCache(),
          },
        },
        {
          provide: AuditService,
          useValue: { logAwait: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SchoolCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    authorize = jest.spyOn(
      moduleRef.get(EnrolmentPrerequisiteService),
      'authorize',
    );
    create = jest.spyOn(moduleRef.get(EnrolmentCreateService), 'create');
    app = moduleRef.createNestApplication();
    app.use((req: object, _res: object, next: () => void) => {
      academicSession(req, ACTOR, TENANT);
      Object.assign(req, { user: { sub: ACTOR, tenant_id: TENANT } });
      next();
    });
    app.useGlobalInterceptors(moduleRef.get(IdempotencyInterceptor));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('fresh transport identities read the consumed prerequisite and same membership through the services', async () => {
    const prerequisiteBody = {
      organization_id: SCHOOL,
      learner_id: LEARNER,
      prerequisite_kind: 'EXISTING_LEARNER_RECORD',
      intent_id: '00000000-0000-4000-8000-000000000007',
    };
    const authorized = await request(app.getHttpServer())
      .post('/enrolment-prerequisites')
      .set('Idempotency-Key', 'idem-prerequisite-1')
      .send(prerequisiteBody)
      .expect(201);
    expect(authorized.body.consumed).toBe(false);
    const membershipBody = {
      organization_id: SCHOOL,
      learner_id: LEARNER,
      cohort_version_id: COHORT,
      effective_from: '2026-01-19',
      prerequisite_record_id: authorized.body.id,
      intent_id: '00000000-0000-4000-8000-000000000008',
    };
    const created = await request(app.getHttpServer())
      .post('/enrolment-memberships')
      .set('Idempotency-Key', 'idem-membership-1')
      .send(membershipBody)
      .expect(201);
    expect(tables.enrolment_prerequisite_records[0].consumed_at).toBeInstanceOf(
      Date,
    );

    // Preservation: a transport retry MUST still return the original cached false.
    const cached = await request(app.getHttpServer())
      .post('/enrolment-prerequisites')
      .set('Idempotency-Key', 'idem-prerequisite-1')
      .send(prerequisiteBody)
      .expect(201);
    expect(cached.body).toEqual(authorized.body);
    expect(authorize).toHaveBeenCalledTimes(1);

    const replay = await request(app.getHttpServer())
      .post('/enrolment-memberships')
      .set('Idempotency-Key', 'idem-membership-2')
      .send(membershipBody)
      .expect(201);
    expect(replay.body).toEqual(created.body);
    expect(create).toHaveBeenCalledTimes(2);
    const consumed = await request(app.getHttpServer())
      .post('/enrolment-prerequisites')
      .set('Idempotency-Key', 'idem-prerequisite-2')
      .send(prerequisiteBody)
      .expect(201);
    expect(consumed.body).toEqual({ ...authorized.body, consumed: true });
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(tables.enrolment_memberships).toHaveLength(1);
    expect(tables.enrolment_prerequisite_records).toHaveLength(1);
    console.log(
      'OWN_PREREQUISITE_REPLAY service_consumed=true http_consumed=true authorize_calls=2',
    );
  });
});
