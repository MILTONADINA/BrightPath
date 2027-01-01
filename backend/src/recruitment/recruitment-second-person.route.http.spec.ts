/**
 * Feature 32 (PROVISIONAL, b0101): the acts that need a second person, through
 * the SHIPPED module, RolesGuard and capability guards. Only the database and
 * the session are replaced; no `user_roles` row exists for anyone.
 */
import {
  Global,
  Module,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { AuditService } from '../audit/audit.service';
import { RecruitmentModule } from './recruitment.module';

jest.setTimeout(120_000);

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class ValidationModule {}

/** The audit row is proved by its own module; here it only has to resolve. */
@Global()
@Module({
  providers: [
    { provide: AuditService, useValue: { logAwait: () => Promise.resolve() } },
  ],
  exports: [AuditService],
})
class AuditDoubleModule {}

const OTHER = '30000000-0000-4000-8000-000000000003';
const ID = '40000000-0000-4000-8000-000000000001';
const INTENT = '60000000-0000-4000-8000-000000000001';
const POLICY = 'recruitment.policy.manage';
const PUBLISH = 'recruitment.requisition.publish';
const DECIDE = 'recruitment.decision.record';

const staff = (id: string, full_name: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  status: 'active',
  archived_at: null,
  full_name,
  email: `${full_name.split(' ')[0].toLowerCase()}@school.example`,
});

function world(tables: Record<string, Row[]> = {}) {
  const w = grantWorld({
    profiles: [staff(PERSON, 'Ada Person'), staff(OTHER, 'Bo Other')],
    ...tables,
  });
  const session = { elevated: true };
  w.db.$queryRaw = () =>
    Promise.resolve(
      session.elevated
        ? [
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 1,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  return { w, session };
}

const draftPolicy = (author: string): Row => ({
  id: ID,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  version_no: 1,
  policy_reference: 'policy-1',
  required_application_fields: ['full_name'],
  status: 'draft',
  created_by_user_id: author,
  created_at: new Date(),
});

describe('recruitment acts that need a second person', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const serve = async (w: ReturnType<typeof world>['w']) => {
    app ??= await moduleOver(
      w,
      [RecruitmentModule, ValidationModule, AuditDoubleModule],
      {
        sessionId: 'session-1',
      },
    );
    return request(app.getHttpServer());
  };
  const publishPolicy = async (w: ReturnType<typeof world>['w']) =>
    (await serve(w))
      .post(`/recruitment/policies/${ID}/publish`)
      .send({ intent_id: INTENT });

  const policyWorld = (author: string) => {
    const made = world({
      recruitment_policy_versions: [draftPolicy(author)],
    });
    const grant = made.w.named(POLICY);
    const untouched = () => {
      expect(made.w.rows('recruitment_policy_versions')[0].status).toBe(
        'draft',
      );
      expect(made.w.rows('recruitment_policy_intents')).toEqual([]);
    };
    return { ...made, grant, untouched };
  };

  it("publishes another person's policy draft and replays it", async () => {
    const { w } = policyWorld(OTHER);
    const first = await publishPolicy(w);
    expect(first.status).toBeLessThan(300);
    expect(w.rows('recruitment_policy_versions')[0].status).toBe('published');
    const replay = await publishPolicy(w);
    expect(replay.body.id).toBe(first.body.id);
  });

  it("refuses the drafter's own publication", async () => {
    const { w, untouched } = policyWorld(PERSON);
    const response = await publishPolicy(w);
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).toContain('SECOND_PERSON');
    untouched();
  });

  it.each(['the grant', 'the second factor'])(
    'writes nothing when %s ends after the guard, and keeps the key free',
    async (lost) => {
      const { w, session, grant, untouched } = policyWorld(OTHER);
      const versions = w.db.recruitment_policy_versions as {
        findFirst: (query: unknown) => Promise<Row | null>;
      };
      const read = versions.findFirst;
      versions.findFirst = (query) => {
        versions.findFirst = read;
        if (lost === 'the grant') w.revoke(grant);
        else session.elevated = false;
        return read(query);
      };
      const response = await publishPolicy(w);
      expect(response.status).toBe(403);
      untouched();
    },
  );

  it('gives a stored answer only to a caller who still holds the grant', async () => {
    const { w, grant } = policyWorld(OTHER);
    expect((await publishPolicy(w)).status).toBeLessThan(300);
    w.revoke(grant);
    expect((await publishPolicy(w)).status).toBe(403);
  });

  it('refuses publication of a requisition the caller wrote or edited', async () => {
    for (const operation of ['requisition.create', 'requisition.edit']) {
      const { w } = world({
        recruitment_requisitions: [
          {
            id: ID,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            status: 'draft',
            revision: 1,
          },
        ],
        recruitment_operation_intents: [
          {
            tenant_id: TENANT,
            requisition_id: ID,
            actor_user_id: PERSON,
            operation,
            intent_id: 'earlier',
          },
        ],
      });
      w.named(PUBLISH);
      const response = await (
        await serve(w)
      )
        .post(`/recruitment/requisitions/${ID}/publish`)
        .send({ intent_id: INTENT, reviewed_revision: 1 });
      expect(response.status).toBe(403);
      expect(JSON.stringify(response.body)).toContain('SECOND_PERSON');
      expect(w.rows('recruitment_requisitions')[0].status).toBe('draft');
      await app?.close();
      app = undefined;
    }
  });

  it('refuses a one-person supersession', async () => {
    const { w } = world();
    w.named(PUBLISH);
    const response = await (
      await serve(w)
    )
      .post(`/recruitment/requisitions/${ID}/supersede`)
      .send({ intent_id: INTENT, location: 'Annex' });
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).toContain('SECOND_PERSON');
  });

  it.each([
    ['who entered the application', PERSON, 'x@y.example', []],
    ['who is the applicant', OTHER, 'ADA@school.example', []],
    [
      'who scored it',
      OTHER,
      'x@y.example',
      [{ id: 'score', interviewer_user_id: PERSON }],
    ],
  ])('refuses a decision by a person %s', async (_who, by, email, scores) => {
    const { w } = world({
      recruitment_applications: [
        {
          id: ID,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          requisition_id: ID,
          status: 'submitted',
          version: 1,
          submitted_by_user_id: by,
          fields: { contact_email: email },
        },
      ],
      recruitment_assessments: (scores as Row[]).map((score) => ({
        ...score,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: ID,
      })),
    });
    w.named(DECIDE);
    const response = await (
      await serve(w)
    )
      .post(`/recruitment/applications/${ID}/decisions`)
      .send({
        intent_id: INTENT,
        application_version: 1,
        criteria_revision: 1,
        evidence_digest: 'a'.repeat(64),
        outcome: 'proceed',
        reasons: ['Meets the criteria'],
      });
    expect(JSON.stringify(response.body)).toContain('SECOND_PERSON');
    expect(response.status).toBe(403);
    expect(w.rows('recruitment_decisions')).toEqual([]);
  });

  describe('the staff picker', () => {
    const list = async (w: ReturnType<typeof world>['w'], school = SCHOOL) =>
      (await serve(w)).get(
        `/recruitment/staff-candidates?organization_id=${school}`,
      );

    it('names the staff of the one school and nothing else', async () => {
      const { w } = world();
      w.named(PUBLISH);
      const response = await list(w);
      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([{ id: PERSON, name: 'Ada Person' }]);
    });

    it("refuses another school's list", async () => {
      const { w } = world();
      w.named(PUBLISH);
      expect([403, 404]).toContain((await list(w, SIBLING)).status);
    });
  });
});
