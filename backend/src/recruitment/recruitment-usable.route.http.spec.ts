/**
 * Feature 32 FR-019 to FR-023 through the SHIPPED module and the real RolesGuard
 * and capability guards. Only the database, the audit writer and the session
 * are replaced, and no `user_roles` row exists for anyone.
 */
import {
  Global,
  Module,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { RecruitmentModule } from './recruitment.module';

jest.setTimeout(120_000);

@Global()
@Module({
  providers: [
    { provide: AuditService, useValue: { logAwait: () => Promise.resolve() } },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
  exports: [AuditService],
})
class HarnessModule {}

const OTHER = '30000000-0000-4000-8000-000000000009';
const id = (n: number) => `40000000-0000-4000-8000-0000000000${n}`;
const INTENT = id(99);
const DIGEST = 'a'.repeat(64);

const POLICY = 'recruitment.policy.manage';
const PUBLISH = 'recruitment.requisition.publish';
const REVIEW = 'recruitment.application.review';
const DECIDE = 'recruitment.decision.record';
const ISSUE = 'recruitment.offer.issue';

const SUPPORT = {
  actorSub: OTHER,
  impersonationSessionId: '50000000-0000-4000-8000-000000000001',
};

const policy = (over: Row = {}): Row => ({
  id: id(10),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  version_no: 1,
  policy_reference: 'HR-POL-1',
  status: 'draft',
  required_application_fields: ['full_name'],
  created_by_user_id: OTHER,
  approved_by_user_id: null,
  approved_at: null,
  created_at: new Date(),
  ...over,
});

const staffRow = (n: number, user: string, over: Row = {}): Row => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  user_id: user,
  designation: 'Teacher',
  department: 'Science',
  employment_status: 'active',
  deleted_at: null,
  ...over,
});

const named = (user: string, full_name: string): Row => ({
  id: user,
  tenant_id: TENANT,
  full_name,
  status: 'active',
  archived_at: null,
});

const requisition = (organization_id: string): Row => ({
  id: id(20),
  tenant_id: TENANT,
  organization_id,
  requisition_key: id(21),
  version_no: 1,
  revision: 1,
  status: 'draft',
  purpose: 'Teach physics',
  essential_criteria: ['Degree'],
  location: 'Main campus',
  terms_ref: 'T-1',
  compensation_min: null,
  compensation_max: null,
  currency: null,
  reviewer_ids: [],
  conflict_declarations: [],
  outreach_channels: [],
  policy_version_no: 1,
  published_at: null,
  published_by_user_id: null,
  created_at: new Date(),
});

const application = (organization_id: string): Row => ({
  id: id(30),
  tenant_id: TENANT,
  organization_id,
  requisition_id: id(20),
  requisition_revision: 1,
  version: 1,
  fields: { full_name: 'Ada Applicant' },
  duplicate_review_flag: false,
  status: 'submitted',
  submitted_at: new Date(),
  withdrawn_at: null,
});

const offer = (organization_id: string): Row => ({
  id: id(40),
  tenant_id: TENANT,
  organization_id,
  requisition_id: id(20),
  application_id: id(30),
  version_no: 1,
  supersedes_offer_id: null,
  compensation_min: '1.0000',
  compensation_max: '2.0000',
  currency: 'KES',
  start_date: new Date('2027-02-01'),
  terms_ref: 'T-1',
  terms_digest: DIGEST,
  state: 'issued',
  decided_at: null,
  issued_at: new Date(),
});

const decision = (organization_id: string): Row => ({
  id: id(50),
  tenant_id: TENANT,
  organization_id,
  application_id: id(30),
  application_version: 1,
  criteria_revision: 1,
  evidence_digest: DIGEST,
  outcome: 'proceed',
  reasons: ['Degree'],
  recorded_at: new Date(),
});

function world(tables: Record<string, Row[]> = {}): GrantWorld {
  const w = grantWorld({
    profiles: [
      named(PERSON, 'Pat Person'),
      named(OTHER, 'Olu Other'),
      named(id(61), 'Sib Staff'),
      named(id(62), 'Former Staff'),
    ],
    ...tables,
  });
  // The provider-owned elevation read of this session.
  w.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: 'factor-1',
        elevated_at: new Date(),
        principal_epoch: 1,
        has_verified_factor: true,
      },
    ]);
  return w;
}

describe('recruitment is usable and stays inside one school', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const server = async (w: GrantWorld, user: Row = {}) => {
    await app?.close();
    app = await moduleOver(w, [HarnessModule, RecruitmentModule], {
      sessionId: 'session-1',
      ...user,
    });
    return request(app.getHttpServer());
  };

  describe('FR-019 two people publish a policy', () => {
    const publish = `/recruitment/policies/${id(10)}/publish`;

    it.each([
      ['the drafter', PERSON],
      ['a draft with no recorded drafter', null],
    ])('refuses %s and changes nothing', async (_label, drafter) => {
      const w = world({
        recruitment_policy_versions: [policy({ created_by_user_id: drafter })],
      });
      w.named(POLICY);
      const http = await server(w);
      const res = await http.post(publish).send({ intent_id: INTENT });
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).toContain(
        'RECRUITMENT.POLICY.SELF_PUBLISH_FORBIDDEN',
      );
      expect(w.rows('recruitment_policy_versions')[0].status).toBe('draft');
    });

    it('lets a second holder publish', async () => {
      const w = world({ recruitment_policy_versions: [policy()] });
      w.named(POLICY);
      const http = await server(w);
      const res = await http.post(publish).send({ intent_id: INTENT });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        status: 'published',
        approved_by_user_id: PERSON,
        created_by_user_id: OTHER,
      });
    });
  });

  describe('FR-020 staff options', () => {
    const path = `/recruitment/staff-options?organization_id=${SCHOOL}`;
    const tables = () => ({
      staff: [
        staffRow(70, OTHER),
        staffRow(71, id(61), { organization_id: SIBLING }),
        staffRow(72, id(62), { employment_status: 'terminated' }),
        staffRow(73, id(63), { tenant_id: OTHER_TENANT }),
      ],
    });

    it('lists the current staff of that school by name', async () => {
      const w = world(tables());
      w.named(PUBLISH);
      const res = await (await server(w)).get(path);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([
        {
          user_id: OTHER,
          name: 'Olu Other',
          designation: 'Teacher',
          department: 'Science',
        },
      ]);
    });

    it.each<[string, (w: GrantWorld) => unknown, Row]>([
      ['no grant', () => undefined, {}],
      [
        'a grant at another school',
        (w) => w.named(PUBLISH, { organization_id: SIBLING }),
        {},
      ],
      ['a support session', (w) => w.named(PUBLISH), SUPPORT],
    ])('refuses %s', async (_label, arrange, user) => {
      const w = world(tables());
      arrange(w);
      const res = await (await server(w, user)).get(path);
      expect([403, 404]).toContain(res.status);
      expect(res.body.data).toBeUndefined();
    });
  });

  describe('FR-022 decisions of one application', () => {
    const path = `/recruitment/applications/${id(30)}/decisions`;
    const tables = (school = SCHOOL) => ({
      recruitment_applications: [application(school)],
      recruitment_decisions: [decision(school)],
    });

    it.each([REVIEW, DECIDE])('admits %s', async (capability) => {
      const w = world(tables());
      w.named(capability);
      const res = await (await server(w)).get(path);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject([{ id: id(50) }]);
    });

    it('refuses no grant and a support session', async () => {
      const bare = world(tables());
      expect((await (await server(bare)).get(path)).status).toBe(403);
      const held = world(tables());
      held.named(DECIDE);
      expect((await (await server(held, SUPPORT)).get(path)).status).toBe(403);
    });

    it("does not show another school's decisions", async () => {
      const w = world(tables(SIBLING));
      w.named(DECIDE);
      expect((await (await server(w)).get(path)).status).toBe(404);
    });
  });

  describe('FR-023 another school by id', () => {
    const tables = (school: string) => ({
      recruitment_requisitions: [requisition(school)],
      recruitment_applications: [application(school)],
      recruitment_offers: [offer(school)],
      recruitment_policy_versions: [policy({ status: 'published' })],
    });
    const calls: [
      string,
      'get' | 'post',
      string,
      string,
      object | undefined,
    ][] = [
      [
        'checklist',
        'get',
        PUBLISH,
        `requisitions/${id(20)}/checklist`,
        undefined,
      ],
      [
        'publish',
        'post',
        PUBLISH,
        `requisitions/${id(20)}/publish`,
        { intent_id: INTENT, reviewed_revision: 1 },
      ],
      ['packet', 'get', REVIEW, `applications/${id(30)}/packet`, undefined],
      [
        'offer acceptance',
        'post',
        ISSUE,
        `offers/${id(40)}/accept`,
        {
          intent_id: INTENT,
          terms_digest: DIGEST,
          acceptance_evidence_ref: 'signed-letter',
        },
      ],
    ];

    it.each(calls)(
      'answers not found for the %s',
      async (_label, verb, capability, path, body) => {
        const w = world(tables(SIBLING));
        w.named(capability);
        const res = await (
          await server(w)
        )
          [verb](`/recruitment/${path}`)
          .send(body);
        expect(res.status).toBe(404);
        expect(w.rows('recruitment_offers')[0].state).toBe('issued');
        expect(w.rows('recruitment_requisitions')[0].status).toBe('draft');
      },
    );

    // The same ids at the holder's own school are found: the 404 is the scope.
    it.each(calls.filter(([, verb]) => verb === 'get'))(
      'finds the %s of the own school',
      async (_label, verb, capability, path) => {
        const w = world(tables(SCHOOL));
        w.named(capability);
        const res = await (await server(w))[verb](`/recruitment/${path}`);
        expect(res.status).toBe(200);
      },
    );
  });
});
