/**
 * Feature 91 FR-023 and FR-022 (J059): the two-person accommodation request
 * chain over HTTP, through the real grant guard and reader. Only SupabaseGuard
 * is stood in, to say who is signed in. Holders have access_grants rows only,
 * never a user_roles row.
 */
import { ExecutionContext, INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { map } from 'rxjs';
import request from 'supertest';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../../common/validation/response-projection';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { matches, table } from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { TvetAccommodationAssignedController } from '../tvet-accommodation-assigned.controller';
import { TvetAccommodationChoicesController } from '../tvet-accommodation-choices.controller';
import { TvetAccommodationRequestsController } from '../tvet-accommodation-requests.controller';
import { TvetCompetencyAccommodationsController } from '../tvet-competency-accommodations.controller';
import { TvetAccommodationChoicesService } from './tvet-accommodation-choices.service';
import { TvetAccommodationGrantGuard } from './tvet-accommodation-grant.guard';
import { TvetAccommodationRequestsService } from './tvet-accommodation-requests.service';
import * as audit from './tvet-competency-audit.helper';
import { TvetCompetencyAccommodationsService } from './tvet-competency-accommodations.service';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const SCHOOL = id(2);
const SIBLING = id(3);
const LEARNER = id(4);
const UNIT = id(5);
const RULE = id(6);
const ATTEMPT = id(7);
const ENTERER = id(11);
const APPROVER = id(12);
const READER = id(13);
const NOBODY = id(14);
const ELSEWHERE = id(15);
const ASSESSOR = id(16);
const REASON = 'Has a hearing impairment (health note)';
const PEOPLE = [ENTERER, APPROVER, READER, NOBODY, ELSEWHERE, ASSESSOR];
const staffIdOf = (user: string) => id(100 + PEOPLE.indexOf(user));

type Row = Record<string, unknown>;

const roleGrant = (user: string, school: string): Row => ({
  id: `role-${user}-${school}`,
  tenant_id: TENANT,
  organization_id: school,
  scope_kind: 'SCHOOL',
  principal_id: user,
  role: 'teacher',
  status: 'ACTIVE',
  effective_from: new Date(0),
  effective_to: null,
});
const namedGrant = (user: string, school: string, operation: string): Row => ({
  ...roleGrant(user, school),
  id: `named-${user}-${operation}`,
  role: null,
  delegable: false,
  operations: [operation],
  mfa_condition: 'REQUIRED',
});

const GRANTS: Row[] = [
  ...PEOPLE.map((user) =>
    roleGrant(user, user === ELSEWHERE ? SIBLING : SCHOOL),
  ),
  namedGrant(ENTERER, SCHOOL, 'tvet.accommodation.approve'),
  namedGrant(APPROVER, SCHOOL, 'tvet.accommodation.approve'),
  namedGrant(READER, SCHOOL, 'tvet.accommodation.read'),
  namedGrant(ELSEWHERE, SIBLING, 'tvet.accommodation.approve'),
];

/** `operations: { has }` is not modelled by the shared matcher. */
function grantMatches(row: Row, where: Row): boolean {
  if (!matches(row, where)) return false;
  const text = JSON.stringify(where);
  const has = /"has":"([^"]+)"/.exec(text)?.[1];
  return (
    !has || row.role !== null || (row.operations as string[]).includes(has)
  );
}

const RULE_DEFINITION = {
  vocabulary: { competent: ['C'], notYetCompetent: ['NYC'] },
  components: [{ key: 'theory', evidenceForms: ['written'] }],
  composition: { kind: 'all', components: ['theory'] },
  accommodations: [
    { key: 'oral-alt', componentKey: 'theory', evidenceForm: 'oral' },
  ],
  assessorAuthority: {
    requireQualification: false,
    requireIndependence: false,
    requireSecondAssessor: false,
  },
  attemptPolicy: null,
  awardRule: null,
};

describe('FR-023 accommodation requests (J059)', () => {
  let app: INestApplication;
  let audits: jest.SpyInstance;
  const db = {
    requests: table([], [['tenant_id', 'intent_id']]),
    accommodations: table(
      [],
      [
        ['tenant_id', 'intent_id'],
        ['tenant_id', 'request_id'],
      ],
    ),
  };
  const prisma = {
    access_grants: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(GRANTS.filter((row) => grantMatches(row, where))),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    organizations: {
      findFirst: ({ where }: { where: { AND: [{ id: string }] } }) =>
        Promise.resolve(
          [SCHOOL, SIBLING].includes(where.AND[0].id)
            ? { id: where.AND[0].id }
            : null,
        ),
    },
    profiles: {
      findFirst: () => Promise.resolve({ status: null, archived_at: null }),
    },
    staff: {
      findFirst: ({ where }: { where: { user_id: string } }) =>
        Promise.resolve({ id: staffIdOf(where.user_id) }),
    },
    students: table(
      [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          admission_number: 'A-1',
          first_name: 'Amina',
          last_name: 'Otieno',
          deleted_at: null,
        },
      ],
      [],
    ),
    competency_unit_versions: table(
      [
        {
          id: UNIT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          unit_key: 'WELD-1',
          version_no: 2,
          state: 'published',
          rule_version_id: RULE,
        },
      ],
      [],
    ),
    competency_rule_versions: table(
      [
        {
          id: RULE,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          version_no: 1,
          approved_at: new Date(0),
          definition: RULE_DEFINITION,
        },
      ],
      [],
    ),
    competency_attempts: table(
      [
        {
          id: ATTEMPT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: LEARNER,
          unit_version_id: UNIT,
          rule_version_id: RULE,
          opened_by: staffIdOf(ASSESSOR),
        },
      ],
      [],
    ),
    competency_accommodation_requests: db.requests,
    competency_accommodations: db.accommodations,
    $transaction: (work: (tx: unknown) => unknown): unknown => work(prisma),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        TvetAccommodationRequestsController,
        TvetAccommodationChoicesController,
        TvetAccommodationAssignedController,
        TvetCompetencyAccommodationsController,
      ],
      providers: [
        TvetAccommodationRequestsService,
        TvetAccommodationChoicesService,
        TvetCompetencyAccommodationsService,
        TvetAccommodationGrantGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          const sub = req.headers['x-actor'];
          req.user = {
            sub,
            tenant_id: TENANT,
            ...(req.headers['x-support']
              ? { actorSub: id(99), impersonationSessionId: id(98) }
              : {}),
          };
          attachSnapshot(req, {
            kind: 'request',
            subjectId: sub,
            principalTenantId: TENANT,
            mfa: {
              requireMfa: false,
              factor: null,
              sessionProven: !req.headers['x-no-factor'],
              hasVerifiedFactor: true,
            },
          } as never);
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    // The production interceptor's FR-006 projection, without its envelope.
    app.useGlobalInterceptors({
      intercept: (context, next) =>
        next.handle().pipe(
          map((data: unknown) => {
            const dto = Reflect.getMetadata(
              RESPONSE_DTO_KEY,
              context.getHandler(),
            ) as Type<unknown> | undefined;
            return dto ? projectResponse(dto, data) : data;
          }),
        ),
    });
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    db.requests.rows.length = 0;
    db.accommodations.rows.length = 0;
    audits = jest
      .spyOn(audit, 'writeTvetCompetencyAudit')
      .mockResolvedValue(undefined);
  });
  afterEach(() => audits.mockRestore());

  const as = (actor: string, headers: Record<string, string> = {}) => ({
    get: (path: string, query: Record<string, unknown> = {}) =>
      request(app.getHttpServer())
        .get(path)
        .set({ 'x-actor': actor, ...headers })
        .query({ organization_id: SCHOOL, ...query }),
    post: (path: string, body: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(path)
        .set({ 'x-actor': actor, ...headers })
        .send({ organization_id: SCHOOL, ...body }),
  });
  const REQUESTS = '/tvet/accommodation-requests';
  const newRequest = {
    student_id: LEARNER,
    unit_version_id: UNIT,
    accommodation_key: 'oral-alt',
    reason: REASON,
    intent_id: id(21),
  };
  const enter = async () =>
    (await as(ENTERER).post(REQUESTS, newRequest).expect(201)).body.id;
  const approval = { approval_reference: 'AR-1', intent_id: id(22) };

  it('admits a grant-only holder to enter a request; the answer has no reason', async () => {
    const res = await as(ENTERER).post(REQUESTS, newRequest).expect(201);
    expect(res.body.accommodation_key).toBe('oral-alt');
    expect(JSON.stringify(res.body)).not.toContain(REASON);
    expect(db.requests.rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      rule_version_id: RULE,
      requested_by: ENTERER,
      reason: REASON,
    });
    expect(JSON.stringify(audits.mock.calls.map((c) => c[6]))).not.toContain(
      REASON,
    );
  });

  it('refuses an adjustment the rule does not define', async () => {
    await as(ENTERER)
      .post(REQUESTS, { ...newRequest, accommodation_key: 'other' })
      .expect((r) =>
        expect(r.body.code).toBe('COMPETENCY.ACCOMMODATION_UNAPPROVED'),
      );
    expect(db.requests.rows).toHaveLength(0);
  });

  it.each([
    ['no grant', NOBODY, {}, 403],
    ['the read grant', READER, {}, 403],
    ['a grant of another school', ELSEWHERE, {}, 403],
    ['a support session', ENTERER, { 'x-support': '1' }, 403],
    ['no second factor', ENTERER, { 'x-no-factor': '1' }, 403],
  ])('refuses entering with %s', async (_name, actor, headers, status) => {
    await as(actor, headers).post(REQUESTS, newRequest).expect(status);
    expect(db.requests.rows).toHaveLength(0);
  });

  it('lists requests without the reason and shows it only on one request', async () => {
    const requestId = await enter();
    for (const holder of [READER, APPROVER]) {
      const list = await as(holder).get(REQUESTS).expect(200);
      expect(list.body.data).toHaveLength(1);
      expect(list.body.data[0]).toMatchObject({
        id: requestId,
        approved: false,
      });
      expect(JSON.stringify(list.body)).not.toContain(REASON);
      const one = await as(holder).get(`${REQUESTS}/${requestId}`).expect(200);
      expect(one.body.reason).toBe(REASON);
    }
  });

  it.each([
    ['no grant', NOBODY, {}, 403],
    ['a grant of another school', ELSEWHERE, {}, 403],
    ['a support session', READER, { 'x-support': '1' }, 403],
    ['the assessor, who holds no grant', ASSESSOR, {}, 403],
  ])('refuses both reads with %s', async (_name, actor, headers, status) => {
    const requestId = await enter();
    for (const path of [REQUESTS, `${REQUESTS}/${requestId}`]) {
      const res = await as(actor, headers).get(path).expect(status);
      expect(JSON.stringify(res.body)).not.toContain(REASON);
    }
  });

  it('a holder at another school does not find this school’s request there', async () => {
    const requestId = await enter();
    await as(ELSEWHERE)
      .get(`${REQUESTS}/${requestId}`, { organization_id: SIBLING })
      .expect(404);
  });

  it('refuses the approval of one’s own request', async () => {
    const requestId = await enter();
    const res = await as(ENTERER)
      .post(`${REQUESTS}/${requestId}/approval`, approval)
      .expect(403);
    expect(res.body.code).toBe('OPERATION.NOT_PERMITTED');
    expect(db.accommodations.rows).toHaveLength(0);
  });

  it.each([
    ['the read grant', READER, {}],
    ['no grant', NOBODY, {}],
    ['a grant of another school', ELSEWHERE, {}],
    ['a support session', APPROVER, { 'x-support': '1' }],
  ])('refuses an approval with %s', async (_name, actor, headers) => {
    const requestId = await enter();
    await as(actor, headers)
      .post(`${REQUESTS}/${requestId}/approval`, approval)
      .expect(403);
    expect(db.accommodations.rows).toHaveLength(0);
  });

  it('a second person approves once; the record carries no reason', async () => {
    const requestId = await enter();
    const path = `${REQUESTS}/${requestId}/approval`;
    const res = await as(APPROVER).post(path, approval).expect(201);
    expect(res.body).toMatchObject({
      student_id: LEARNER,
      accommodation_key: 'oral-alt',
      approved_by: staffIdOf(APPROVER),
    });
    expect(JSON.stringify(res.body)).not.toContain(REASON);
    expect(JSON.stringify(db.accommodations.rows)).not.toContain(REASON);
    await as(APPROVER).post(path, approval).expect(201);
    await as(APPROVER)
      .post(path, { ...approval, intent_id: id(23) })
      .expect(409);
    expect(db.accommodations.rows).toHaveLength(1);
    const list = await as(READER).get(REQUESTS).expect(200);
    expect(list.body.data[0].approved).toBe(true);
  });

  it('FR-022: the approval records answer a holder, never a reason', async () => {
    const requestId = await enter();
    await as(APPROVER)
      .post(`${REQUESTS}/${requestId}/approval`, approval)
      .expect(201);
    const query = { student_id: LEARNER, unit_version_id: UNIT };
    const res = await as(READER).get('/tvet/accommodations', query).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toContain(REASON);
    await as(NOBODY).get('/tvet/accommodations', query).expect(403);
    await as(ELSEWHERE).get('/tvet/accommodations', query).expect(403);
    await as(READER, { 'x-support': '1' })
      .get('/tvet/accommodations', query)
      .expect(403);
  });

  it('the assigned assessor sees only the approved adjustment', async () => {
    const assigned = '/tvet/accommodation-assigned';
    const requestId = await enter();
    const before = await as(ASSESSOR)
      .get(assigned, { attempt_id: ATTEMPT })
      .expect(200);
    expect(before.body.data).toEqual([]);
    await as(APPROVER)
      .post(`${REQUESTS}/${requestId}/approval`, approval)
      .expect(201);
    const res = await as(ASSESSOR)
      .get(assigned, { attempt_id: ATTEMPT })
      .expect(200);
    expect(Object.keys(res.body.data[0]).sort()).toEqual([
      'accommodation_key',
      'approved_at',
      'id',
      'rule_version_id',
      'student_id',
      'unit_version_id',
    ]);
    expect(JSON.stringify(res.body)).not.toContain(REASON);
    expect(JSON.stringify(res.body)).not.toContain('AR-1');
    await as(NOBODY).get(assigned, { attempt_id: ATTEMPT }).expect(404);
    await as(APPROVER).get(assigned, { attempt_id: ATTEMPT }).expect(404);
    await as(ASSESSOR, { 'x-support': '1' })
      .get(assigned, { attempt_id: ATTEMPT })
      .expect(403);
  });

  it('offers learners, unit versions and adjustments as bounded lists', async () => {
    const learners = await as(ENTERER)
      .get('/tvet/accommodation-choices/learners')
      .expect(200);
    expect(learners.body.data).toEqual([
      { id: LEARNER, admission_number: 'A-1', name: 'Amina Otieno' },
    ]);
    const units = await as(ENTERER)
      .get('/tvet/accommodation-choices/unit-versions')
      .expect(200);
    expect(units.body.data).toEqual([
      {
        id: UNIT,
        unit_key: 'WELD-1',
        version_no: 2,
        adjustments: [
          { key: 'oral-alt', component: 'theory', evidence_form: 'oral' },
        ],
      },
    ]);
    for (const path of ['learners', 'unit-versions']) {
      await as(READER).get(`/tvet/accommodation-choices/${path}`).expect(403);
      await as(ELSEWHERE)
        .get(`/tvet/accommodation-choices/${path}`)
        .expect(403);
      await as(ENTERER)
        .get(`/tvet/accommodation-choices/${path}`, { limit: 101 })
        .expect(400);
    }
  });
});
