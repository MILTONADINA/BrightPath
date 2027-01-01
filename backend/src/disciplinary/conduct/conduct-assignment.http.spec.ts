/**
 * Feature 60 FR-028 / FR-029 through HTTP on the built module: one named
 * person drafts, another approves the version read, and the place that uses
 * the record obeys it. Only the database client and token check are doubles.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { AuditModule } from '../../audit/audit.module';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { CacheModule } from '../../cache/cache.module';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ACTOR,
  ConductAuthorityDb,
  RECIPIENT,
  SCHOOL,
  seedNomination,
  TENANT,
  uid,
  world,
} from './conduct-authority-db.spec-helper';
import { ConductAssignmentService } from './conduct-assignment.service';
import { conductReplayView } from './conduct-assignment.replay';
import { ownSafetyScreen } from '../../ux-journeys/record-screen-publication.helper';

const OWN_SAFETY_SCREEN = 'conduct.measure_responsibility.own_list';
import {
  decidePartitions,
  grantedRecords,
  loadPrincipalGrants,
} from './conduct-purpose-access.helper';
import { withholdIncidentWitnesses } from '../disciplinary-witness-disclosure.helper';
import { ConductSafetyAssignmentReadModule } from './conduct-safety-assignment-read.module';

const SECOND = uid(60),
  LABEL_ONLY = uid(61),
  SIBLING = uid(30),
  OTHER_TENANT = uid(50),
  MEASURE = uid(70),
  LEARNER = uid(71);
const base = (school = SCHOOL) => `/disciplinary/conduct/schools/${school}`;

describe('feature 60 FR-028 / FR-029 two-person conduct assignments', () => {
  let app: INestApplication;
  let db: ConductAuthorityDb;
  let user: Record<string, unknown>;
  let acting: string | null;

  const as = (sub: string, extra: Record<string, unknown> = {}) => {
    user = { sub, tenant_id: TENANT, ...extra };
  };
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];
  const post = (path: string, body: object) =>
    request(server()).post(path).send(body);
  const get = (path: string) => request(server()).get(path);
  const rows = (table: string) => db.rows(table);

  beforeEach(async () => {
    db = world().db;
    for (const id of [SECOND, LABEL_ONLY]) {
      db.seed('profiles', { id, tenant_id: TENANT, status: 'active' });
      db.seed('public_users', {
        id,
        tenant_id: TENANT,
        status: 'active',
        first_name: 'Staff',
        last_name: id.slice(-2),
      });
      db.seed('user_roles', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: id,
        role: id === LABEL_ONLY ? 'school_admin' : 'teacher',
      });
    }
    for (const family of [
      'conduct.purpose_grants',
      'conduct.safety_appointments',
    ])
      seedNomination(db, family, {
        id: uid(family.length),
        principal_id: SECOND,
      });
    db.seed('students', {
      id: LEARNER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      first_name: 'Amani',
      last_name: 'Test',
      deleted_at: null,
    });
    db.seed('conduct_protective_measures', {
      id: MEASURE,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: LEARNER,
      action: 'supervised_breaks',
      intent_id: uid(72),
      request_digest: 'x',
      safety_authority_id: ACTOR,
      created_at: new Date(),
      review_by: new Date(Date.now() + 86_400_000),
      expires_at: new Date(Date.now() + 2 * 86_400_000),
    });
    const moduleRef = await Test.createTestingModule({
      imports: [ConductSafetyAssignmentReadModule, AuditModule, CacheModule],
    })
      .overrideProvider(ActingSchoolCapabilities)
      .useValue({ requestSchoolId: () => Promise.resolve(acting) })
      .overrideProvider(PrismaService)
      .useValue(asPrisma(db.client()))
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest<{ user: unknown }>().user = user;
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
    acting = SCHOOL;
    as(ACTOR);
  });

  afterEach(() => app.close());

  const purpose = (n = 1, extra: object = {}) => ({
    intent_id: uid(200 + n),
    kind: 'PURPOSE',
    principal_id: RECIPIENT,
    partition: 'witness',
    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    reason_code: 'school_policy',
    ...extra,
  });
  const measure = (n = 2, extra: object = {}) => ({
    intent_id: uid(200 + n),
    kind: 'MEASURE',
    principal_id: RECIPIENT,
    measure_id: MEASURE,
    reason_code: 'school_policy',
    ...extra,
  });
  const decide = (n: number, version = 1) => ({
    intent_id: uid(300 + n),
    expected_version: version,
  });
  const draft = async (body: object) =>
    (await post(`${base()}/assignment-drafts`, body).expect(201)).body as {
      id: string;
    };
  const approve = (id: string, n = 1, version = 1) =>
    post(`${base()}/assignment-drafts/${id}/approvals`, decide(n, version));
  const live = () =>
    loadPrincipalGrants(db.client(), TENANT, RECIPIENT, SCHOOL);

  it('gives no access until a second person approves, then the read obeys', async () => {
    const { id } = await draft(purpose());
    expect(await live()).toEqual([]);
    as(SECOND);
    const list = await get(`${base()}/assignment-drafts?kind=PURPOSE`);
    expect(list.body.data).toEqual([
      expect.objectContaining({ id, version: 1, may_decide: true }),
    ]);
    await approve(id).expect(201);
    expect((await live()).map((g) => g.partition)).toEqual(['witness']);
    await approve(id).expect(201);
    expect(rows('conduct_purpose_grants')).toHaveLength(1);
  });

  it('puts the responsibility on the assignee’s own list only, until ended', async () => {
    const { id } = await draft(measure());
    as(RECIPIENT);
    expect(
      (await get('/disciplinary/conduct/my-safety-measures')).body.data,
    ).toEqual([]);
    as(SECOND);
    await approve(id).expect(201);
    as(RECIPIENT);
    const mine = await get('/disciplinary/conduct/my-safety-measures');
    expect(mine.body.data).toEqual([
      expect.objectContaining({ id, learner_name: 'Amani Test' }),
    ]);
    expect(JSON.stringify(mine.body)).not.toMatch(/allegation|incident|reason/);
    as(LABEL_ONLY);
    expect(
      (await get('/disciplinary/conduct/my-safety-measures')).body.data,
    ).toEqual([]);
    as(ACTOR);
    await post(
      `${base()}/measure-responsibilities/${id}/endings`,
      decide(9, 2),
    ).expect(201);
    as(RECIPIENT);
    expect(
      (await get('/disciplinary/conduct/my-safety-measures')).body.data,
    ).toEqual([]);
  });

  it('answers the own page id and list only at the acting school', async () => {
    const { id } = await draft(measure());
    as(SECOND);
    await approve(id).expect(201);
    as(RECIPIENT);
    const prisma = asPrisma(db.client());
    const ids = (school: string | null) =>
      ownSafetyScreen(prisma, TENANT, school, RECIPIENT);
    expect(await ids(SCHOOL)).toEqual([OWN_SAFETY_SCREEN]);
    expect(await ids(SIBLING)).toEqual([]);
    expect(await ids(null)).toEqual([]);
    expect(await ownSafetyScreen(prisma, TENANT, SCHOOL, SECOND)).toEqual([]);
    expect(
      await ownSafetyScreen(prisma, OTHER_TENANT, SCHOOL, RECIPIENT),
    ).toEqual([]);
    acting = SIBLING;
    expect(
      (await get('/disciplinary/conduct/my-safety-measures')).body.data,
    ).toEqual([]);
    rows('conduct_protective_measures')[0].expires_at = new Date(0);
    expect(await ids(SCHOOL)).toEqual([]);
  });

  it.each(['draft', 'approval'])(
    'never gives a learner the responsibility, at %s',
    async (when) => {
      const link = () =>
        db.seed('students', {
          id: uid(80),
          tenant_id: TENANT,
          organization_id: SCHOOL,
          profile_id: RECIPIENT,
        });
      if (when === 'draft') {
        link();
        const res = await post(`${base()}/assignment-drafts`, measure());
        expect(res.status).toBe(422);
        expect(res.body.code).toBe('CONDUCT.ASSIGNEE.LEARNER');
        expect(rows('conduct_assignment_proposals')).toEqual([]);
        return;
      }
      const { id } = await draft(measure());
      link();
      as(SECOND);
      expect((await approve(id).expect(422)).body.code).toBe(
        'CONDUCT.ASSIGNEE.LEARNER',
      );
      expect(
        await ownSafetyScreen(asPrisma(db.client()), TENANT, SCHOOL, RECIPIENT),
      ).toEqual([]);
    },
  );

  it('refuses the learner of the measure as drafter and as approver', async () => {
    const learner = () =>
      rows('students').find((r) => r.id === LEARNER) as Record<string, unknown>;
    learner().profile_id = ACTOR;
    await post(`${base()}/assignment-drafts`, measure()).expect(403);
    learner().profile_id = SECOND;
    const { id } = await draft(measure());
    as(SECOND);
    await approve(id).expect(403);
  });

  const INCIDENT = uid(90),
    OTHER_INCIDENT = uid(91),
    FOREIGN_INCIDENT = uid(92);
  const incidents = () => {
    for (const [id, organization_id] of [
      [INCIDENT, SCHOOL],
      [OTHER_INCIDENT, SCHOOL],
      [FOREIGN_INCIDENT, SIBLING],
    ])
      db.seed('behavior_incidents', {
        id,
        tenant_id: TENANT,
        student_id: LEARNER,
        incident_date: new Date('2026-12-01'),
        deleted_at: null,
        students: { tenant_id: TENANT, organization_id },
      });
  };

  it('offers the school’s own records, by learner and day only', async () => {
    incidents();
    const res = await get(`${base()}/grant-records?limit=1`).expect(200);
    expect(res.body.data).toEqual([
      { id: INCIDENT, label: 'Amani Test, 2026-12-01' },
    ]);
    const next = await get(
      `${base()}/grant-records?after=${res.body.nextCursor as string}`,
    ).expect(200);
    expect(next.body.data.map((row: { id: string }) => row.id)).toEqual([
      OTHER_INCIDENT,
    ]);
    for (const [sub, school] of [
      [LABEL_ONLY, SCHOOL],
      [ACTOR, SIBLING],
    ]) {
      as(sub);
      await get(`${base(school)}/grant-records`).expect(403);
    }
  });

  it('grants one record for one purpose, and no other', async () => {
    incidents();
    const { id } = await draft(purpose(1, { incident_id: INCIDENT }));
    as(SECOND);
    const list = await get(`${base()}/assignment-drafts?kind=PURPOSE`);
    expect(list.body.data[0].record_label).toBe('Amani Test, 2026-12-01');
    await approve(id).expect(201);
    const grants = await live();
    const reads = (incident: string | null) =>
      decidePartitions(grants, RECIPIENT, TENANT, SCHOOL, new Date(), incident)
        .granted;
    expect(reads(INCIDENT)).toEqual(['witness']);
    expect(reads(OTHER_INCIDENT)).toEqual([]);
    expect(reads(null)).toEqual([]);

    const legacy = (incident: string) => ({
      id: incident,
      student_id: LEARNER,
      witnesses: 'a name',
    });
    const seen = await withholdIncidentWitnesses(
      asPrisma(db.client()),
      { tenantId: TENANT, actorId: RECIPIENT },
      [legacy(INCIDENT), legacy(OTHER_INCIDENT)],
    );
    expect(seen.map((row) => row.witnesses)).toEqual(['a name', null]);

    rows('conduct_purpose_withdrawals').push({
      grant_id: rows('conduct_purpose_grants')[0].id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(await live()).toEqual([]);
  });

  it('keeps drafts for two records apart', async () => {
    incidents();
    const first = await draft(purpose(1, { incident_id: INCIDENT }));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await draft(purpose(3, { incident_id: OTHER_INCIDENT }));
    as(SECOND);
    await approve(first.id).expect(201);
  });

  it('filters the case list to the records granted, school-wide else', () => {
    const grant = (organizationId: string, incidentId: string | null) => ({
      partition: 'witness' as const,
      principalId: RECIPIENT,
      tenantId: TENANT,
      organizationId,
      expiresAt: null,
      incidentId,
    });
    expect(grantedRecords([grant(SCHOOL, null)], [SCHOOL])).toEqual({});
    expect(
      grantedRecords([grant(SCHOOL, INCIDENT)], [SCHOOL, SIBLING]),
    ).toEqual({
      AND: [
        {
          OR: [
            { students: { organization_id: { in: [] } } },
            { id: INCIDENT, students: { organization_id: SCHOOL } },
          ],
        },
      ],
    });
  });

  it('refuses another school’s record, and a record on a responsibility', async () => {
    incidents();
    await post(
      `${base()}/assignment-drafts`,
      purpose(1, { incident_id: FOREIGN_INCIDENT }),
    ).expect(404);
    await post(
      `${base()}/assignment-drafts`,
      measure(2, { incident_id: INCIDENT }),
    ).expect(422);
    expect(rows('conduct_assignment_proposals')).toEqual([]);
  });

  it('refuses the learner of the record as drafter or approver', async () => {
    incidents();
    const learner = () =>
      rows('students').find((r) => r.id === LEARNER) as Record<string, unknown>;
    learner().profile_id = ACTOR;
    await post(
      `${base()}/assignment-drafts`,
      purpose(1, { incident_id: INCIDENT }),
    ).expect(403);
    learner().profile_id = SECOND;
    const { id } = await draft(purpose(1, { incident_id: INCIDENT }));
    as(SECOND);
    await approve(id).expect(403);
  });

  it.each([
    ['no grant', RECIPIENT, SCHOOL, {}],
    ['a role label only', LABEL_ONLY, SCHOOL, {}],
    ['a support session', ACTOR, SCHOOL, { actorSub: SECOND }],
    ['another school', ACTOR, SIBLING, {}],
    ['another tenant', ACTOR, SCHOOL, { tenant_id: OTHER_TENANT }],
  ])('refuses %s and writes nothing', async (_label, sub, school, extra) => {
    as(sub, extra);
    const res = await post(`${base(school)}/assignment-drafts`, purpose());
    expect([403, 404]).toContain(res.status);
    expect(rows('conduct_assignment_proposals')).toEqual([]);
    expect(rows('audit_logs')).toEqual([]);
  });

  it('refuses the drafter and the subject as the second person', async () => {
    const { id } = await draft(purpose());
    await approve(id).expect(403);
    seedNomination(db, 'conduct.purpose_grants', {
      id: uid(99),
      principal_id: RECIPIENT,
    });
    as(RECIPIENT);
    await approve(id, 2).expect(403);
    expect(await live()).toEqual([]);
  });

  it('approves only the newest draft, in the version read', async () => {
    const first = await draft(purpose(1));
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await draft(purpose(3));
    as(SECOND);
    expect((await approve(first.id).expect(409)).body.code).toBe(
      'CONDUCT.DRAFT.SUPERSEDED',
    );
    await approve(second.id, 2, 2).expect(409);
    expect(await live()).toEqual([]);
  });

  it('refuses the same intent with other content, without any header', async () => {
    await draft(purpose(1));
    const res = await post(
      `${base()}/assignment-drafts`,
      purpose(1, { partition: 'appeal' }),
    ).expect(409);
    expect(res.body.code).toBe('DUPLICATE_INTENT_DIFFERENT_BODY');
    expect(rows('conduct_assignment_proposals')).toHaveLength(1);
  });

  it('reads the live nomination again in the writing transaction', async () => {
    const { id } = await draft(purpose());
    as(SECOND);
    // Revoked once the school lock is taken, inside the writing transaction.
    db.sqlCalls.push = () => {
      for (const row of rows('access_grants'))
        if (row.principal_id === SECOND) row.status = 'REVOKED';
      return 0;
    };
    await approve(id).expect(403);
    expect(await live()).toEqual([]);
  });

  it('demands the second factor of a nomination that requires one', async () => {
    for (const row of rows('access_grants')) row.mfa_condition = 'REQUIRED';
    const res = await post(`${base()}/assignment-drafts`, purpose());
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(rows('conduct_assignment_proposals')).toEqual([]);
  });

  it('passes a stored answer through the same live read', async () => {
    const view = conductReplayView('conduct.purpose_grants');
    const req = { user, params: { organizationId: SCHOOL }, body: {} };
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    const prisma = asPrisma(db.client());
    await expect(view(prisma, TENANT, 'kept', context)).resolves.toBe('kept');
    for (const row of rows('access_grants')) row.status = 'REVOKED';
    await expect(view(prisma, TENANT, 'kept', context)).rejects.toMatchObject({
      status: 403,
      provenNoEffect: true,
    });
  });

  it('says a refusal before the first write left nothing behind', async () => {
    const service = new ConductAssignmentService(
      asPrisma(db.client()),
      new NamedApproverService(asPrisma(db.client()), {
        user: { tenant_id: TENANT },
      }),
    );
    const actor = {
      tenantId: TENANT,
      principalId: ACTOR,
      mfaVerified: false,
      impersonated: false,
    };
    await expect(
      service.draft(actor, SCHOOL, {
        ...purpose(),
        principal_id: ACTOR,
      } as never),
    ).rejects.toMatchObject({ status: 403, provenNoEffect: true });
  });
});
