/**
 * Feature 96 FR-017 and FR-018: onboard, then place. Real routing, DTO pipe,
 * school-capability guard, grant resolution and batch service. The session
 * guard is a fixture; storage is the in-memory stand-in (no database proof).
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AuditService } from '../../audit/audit.service';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SchoolCapabilityGuard } from '../../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import * as enrolmentScope from '../../enrolment-create/enrolment-grant-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrolmentBatchController } from './enrolment-batch.controller';
import { EnrolmentBatchService } from './enrolment-batch.service';
import { placeStore, type Row } from './place-learners.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '12121212-1212-4212-8212-121212121212';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '23232323-2323-4232-8232-232323232323';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const AMINA = '55555555-5555-4555-8555-555555555551';
const BARAKA = '55555555-5555-4555-8555-555555555552';
const OUTSIDER = '55555555-5555-4555-8555-555555555553';
const FOREIGN = '55555555-5555-4555-8555-555555555554';
const COHORT = '66666666-6666-4666-8666-666666666666';
const OTHER_COHORT = '67676767-6767-4676-8676-676767676767';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const YEAR = '78787878-7878-4787-8787-787878787878';
const KIND = 'EXISTING_LEARNER_RECORD';
const BASE = '/api/v1/enrolment-batches';

const learner = (id: string, number: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  admission_number: number,
  current_status: 'active',
  deleted_at: null,
  ...over,
});

function seed(kinds: string[] = [KIND]): Record<string, Row[]> {
  const school = { tenant_id: TENANT, organization_id: SCHOOL };
  return {
    access_grants: [
      {
        id: randomUUID(),
        ...school,
        scope_kind: 'SCHOOL',
        principal_id: ACTOR,
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date('2020-01-01'),
        effective_to: null,
      },
    ],
    access_grant_revocations: [],
    organizations: [SCHOOL, SIBLING].map((id) => ({
      id,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    })),
    tenants: [{ id: TENANT, timezone: 'Africa/Nairobi' }],
    academic_years: [
      {
        id: YEAR,
        tenant_id: TENANT,
        status: 'active',
        end_date: new Date('2099-12-31'),
      },
    ],
    academic_calendar_versions: [
      { id: CALENDAR, ...school, academic_year_id: YEAR },
    ],
    academic_cohort_versions: [COHORT, OTHER_COHORT].map((id) => ({
      id,
      ...school,
      status: 'published',
      calendar_version_id: CALENDAR,
    })),
    students: [
      learner(AMINA, 'LN-1'),
      learner(BARAKA, 'LN-2'),
      learner(OUTSIDER, 'LN-3', { organization_id: SIBLING }),
      learner(FOREIGN, 'LN-4', { tenant_id: OTHER_TENANT }),
    ],
    enrolment_prerequisite_policy_versions: [
      {
        id: randomUUID(),
        ...school,
        status: 'published',
        configuration: { prerequisite_kinds: kinds },
      },
    ],
  };
}

const body = (
  learners: [string, string][] = [
    [AMINA, 'LN-1'],
    [BARAKA, 'LN-2'],
  ],
) => ({
  organization_id: SCHOOL,
  cohort_version_id: COHORT,
  effective_from: '2026-01-02',
  intent_id: randomUUID(),
  items: learners.map(([learner_id, learner_number]) => ({
    item_id: randomUUID(),
    learner_id,
    learner_number,
  })),
});

describe('feature-96 FR-017 place onboarded learners without a typed prerequisite', () => {
  let app: INestApplication;
  let store: ReturnType<typeof placeStore>;

  const start = async (data = seed()) => {
    store = placeStore(data);
    const audit = {
      logAwait: async (
        params: Row,
        opts: { tx: { audit_logs: { create: (a: { data: Row }) => unknown } } },
      ) => {
        await opts.tx.audit_logs.create({ data: params });
      },
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [EnrolmentBatchController],
      providers: [
        EnrolmentBatchService,
        SchoolCapabilityGuard,
        { provide: PrismaService, useValue: store.client },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          req.user = { sub: ACTOR, tenant_id: TENANT };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  };

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  const validate = (input: ReturnType<typeof body>) =>
    request(app.getHttpServer()).post(BASE).send(input);
  const commit = (id: string, intent_id: string) =>
    request(app.getHttpServer())
      .post(`${BASE}/${id}/commit`)
      .send({ intent_id });
  const place = async (input = body()) => {
    const created = await validate(input).expect(201);
    const done = await commit(
      created.body.batch_id ?? created.body.id,
      input.intent_id,
    );
    return { created: created.body, done };
  };
  const outcomes = () =>
    store.rows('learner_batch_items').map((i) => [i.outcome, i.error_code]);
  const written = () => ({
    records: store.rows('enrolment_prerequisite_records').length,
    memberships: store.rows('enrolment_memberships').length,
  });

  it('places each learner with one existing-record prerequisite, consumed once', async () => {
    await start();
    const input = body();
    const { done } = await place(input);
    expect(done.status).toBe(200);
    expect(outcomes()).toEqual([
      ['committed', null],
      ['committed', null],
    ]);
    const records = store.rows('enrolment_prerequisite_records');
    const memberships = store.rows('enrolment_memberships');
    expect(
      records.map((r) => [r.learner_id, r.prerequisite_kind, r.authorized_by]),
    ).toEqual([
      [AMINA, KIND, ACTOR],
      [BARAKA, KIND, ACTOR],
    ]);
    expect(records.map((r) => r.consumed_by_membership_id)).toEqual(
      memberships.map((m) => m.id),
    );
    expect(
      memberships.map((m) => [
        m.learner_id,
        m.cohort_version_id,
        m.organization_id,
      ]),
    ).toEqual([
      [AMINA, COHORT, SCHOOL],
      [BARAKA, COHORT, SCHOOL],
    ]);
    expect(
      store.rows('learner_batch_items').map((i) => i.prerequisite_record_id),
    ).toEqual(records.map((r) => r.id));
    expect(
      store
        .rows('audit_logs')
        .filter((a) => a.resourceType === 'EnrolmentPrerequisiteRecord'),
    ).toHaveLength(2);

    await commit(
      store.rows('learner_batches')[0].id as string,
      input.intent_id,
    ).expect(200);
    expect(written()).toEqual({ records: 2, memberships: 2 });
  });

  it('refuses each item while the published policy does not list the reserved kind', async () => {
    await start(seed(['ACCEPTED_OFFER']));
    await place();
    const code = 'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED';
    expect(outcomes()).toEqual([
      ['conflicted', code],
      ['conflicted', code],
    ]);
    expect(written()).toEqual({ records: 0, memberships: 0 });
  });

  it('checks the policy again at commit, not only at validation', async () => {
    await start();
    const input = body();
    const created = await validate(input).expect(201);
    store.rows('enrolment_prerequisite_policy_versions')[0].configuration = {
      prerequisite_kinds: ['ACCEPTED_OFFER'],
    };
    await commit(
      store.rows('learner_batches')[0].id as string,
      input.intent_id,
    ).expect(200);
    expect(created.status).toBe(201);
    expect(outcomes().map(([, code]) => code)).toEqual([
      'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED',
      'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED',
    ]);
    expect(written()).toEqual({ records: 0, memberships: 0 });
  });

  it('never places a learner twice in one year, and an ended membership does not block', async () => {
    const data = seed();
    const held = (learner_id: string): Row => ({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id,
      cohort_version_id: OTHER_COHORT,
      calendar_version_id: CALENDAR,
      status: 'active',
    });
    const [amina, baraka] = [held(AMINA), held(BARAKA)];
    data.enrolment_memberships = [amina, baraka];
    data.enrolment_membership_ends = [
      {
        id: randomUUID(),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        membership_id: baraka.id,
      },
    ];
    await start(data);
    await place();
    expect(outcomes()).toEqual([
      ['conflicted', 'ENROLMENT_DUPLICATE_ACTIVE'],
      ['committed', null],
    ]);
    expect(written()).toEqual({ records: 1, memberships: 3 });
  });

  it('leaves no record behind when the membership is refused after it was authorized', async () => {
    await start();
    const input = body();
    await validate(input).expect(201);
    store.rows('students')[0].current_status = 'withdrawn';
    await commit(
      store.rows('learner_batches')[0].id as string,
      input.intent_id,
    ).expect(200);
    expect(outcomes()).toEqual([
      ['conflicted', 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED'],
      ['committed', null],
    ]);
    expect(written()).toEqual({ records: 1, memberships: 1 });
    expect(store.rows('enrolment_prerequisite_records')[0].learner_id).toBe(
      BARAKA,
    );
  });

  it('refuses learners of another school or tenant and an unpublished cohort, writing nothing', async () => {
    await start();
    await place(
      body([
        [OUTSIDER, 'LN-3'],
        [FOREIGN, 'LN-4'],
      ]),
    );
    expect(outcomes().map(([outcome]) => outcome)).toEqual([
      'conflicted',
      'conflicted',
    ]);
    expect(written()).toEqual({ records: 0, memberships: 0 });
    store.rows('academic_cohort_versions')[0].status = 'draft';
    await place();
    expect(
      outcomes()
        .slice(2)
        .map(([outcome]) => outcome),
    ).toEqual(['conflicted', 'conflicted']);
    expect(written()).toEqual({ records: 0, memberships: 0 });
  });

  it('needs enrolment authority at the school for items that name no record', async () => {
    await start();
    jest
      .spyOn(enrolmentScope, 'enrolmentGrantScope')
      .mockResolvedValue({ tenantWide: false, organizationIds: [] });
    await validate(body()).expect(403);
    expect(store.rows('learner_batches')).toHaveLength(0);
  });

  it('refuses a sibling school and an ended grant at the guard', async () => {
    await start();
    // Another school answers as if it were not there.
    await validate({ ...body(), organization_id: SIBLING }).expect(404);
    store.rows('access_grants')[0].effective_to = new Date('2021-01-01');
    await validate(body()).expect(403);
    expect(store.rows('learner_batches')).toHaveLength(0);
  });
});
