/**
 * Feature 32 (PROVISIONAL, b0101): policy to employment through the real guard
 * chain, by people who hold only stored grants. Every record is written by a
 * route; only profiles and grants are seeded.
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SCHOOL } from '../auth/role-grants/named-grant-route.spec-helper';
import {
  person,
  recruitmentWorld,
  serveRecruitment,
  staffRow,
} from './recruitment-route-world.spec-helper';

jest.setTimeout(120_000);

const ADA = person(11); // drafts policy and requisition, records the application
const BEA = person(12); // publishes both
const CAM = person(13); // interviews and scores
const DEE = person(14); // decides
const EVE = person(15); // issues, delivers and records acceptance
const FAY = person(16); // converts

const GRANTS: Record<string, string[]> = {
  [ADA]: [
    'recruitment.policy.manage',
    'recruitment.requisition.publish',
    'recruitment.application.review',
  ],
  [BEA]: ['recruitment.policy.manage', 'recruitment.requisition.publish'],
  [CAM]: ['recruitment.interview.score'],
  [DEE]: ['recruitment.decision.record', 'recruitment.application.review'],
  [EVE]: ['recruitment.offer.issue'],
  [FAY]: ['recruitment.conversion.complete'],
};

describe('recruitment from policy to employment by stored grants only', () => {
  let app: INestApplication;
  const w = recruitmentWorld({
    profiles: Object.keys(GRANTS).map((id, n) => staffRow(id, `Person${n}`)),
  });
  beforeAll(async () => {
    for (const [id, capabilities] of Object.entries(GRANTS)) {
      // Membership only: the role row carries no recruitment operation.
      w.grant({ principal_id: id, role: 'teacher' });
      for (const capability of capabilities)
        w.named(capability, { principal_id: id });
    }
    app = await serveRecruitment(w);
  });
  afterAll(() => app.close());

  const as = (sub: string) => {
    w.session.sub = sub;
    return request(app.getHttpServer());
  };
  const ok = (response: request.Response) => {
    expect(
      response.status < 300 ? 'ok' : `${response.status} ${response.text}`,
    ).toBe('ok');
    return response.body as Record<string, any>;
  };

  it('runs every step, each by its own grant', async () => {
    const policy = ok(
      await as(ADA)
        .post('/recruitment/policies')
        .send({
          intent_id: randomUUID(),
          organization_id: SCHOOL,
          policy_reference: 'policy-2027',
          required_application_fields: ['full_name'],
        }),
    );
    ok(
      await as(BEA)
        .post(`/recruitment/policies/${policy.id}/publish`)
        .send({ intent_id: randomUUID() }),
    );
    const requisition = ok(
      await as(ADA)
        .post('/recruitment/requisitions')
        .send({
          intent_id: randomUUID(),
          organization_id: SCHOOL,
          purpose: 'Teach mathematics',
          essential_criteria: ['Mathematics'],
          location: 'Main campus',
          terms_ref: 'terms-2027',
          compensation_min: '1000.00',
          compensation_max: '2000.00',
          currency: 'KES',
          reviewer_ids: [CAM, DEE],
          conflict_declarations: [],
          outreach_channels: ['school_website'],
        }),
    );
    ok(
      await as(BEA)
        .post(`/recruitment/requisitions/${requisition.id}/publish`)
        .send({
          intent_id: randomUUID(),
          reviewed_revision: requisition.revision,
        }),
    );
    const application = ok(
      await as(ADA)
        .post(`/recruitment/requisitions/${requisition.id}/applications`)
        .send({
          intent_id: randomUUID(),
          fields: { full_name: 'Gil Hopeful' },
        }),
    );
    ok(
      await as(CAM)
        .post(`/recruitment/applications/${application.id}/assessments`)
        .send({
          intent_id: randomUUID(),
          criterion_version: requisition.revision,
          scores: { Mathematics: 4 },
        }),
    );
    const packet = ok(
      await as(DEE).get(`/recruitment/applications/${application.id}/packet`),
    );
    const decision = ok(
      await as(DEE)
        .post(`/recruitment/applications/${application.id}/decisions`)
        .send({
          intent_id: randomUUID(),
          application_version: packet.version,
          criteria_revision: packet.criteria_revision,
          evidence_digest: packet.evidence_digest,
          outcome: 'proceed',
          reasons: ['Meets the criteria'],
        }),
    );
    const decisions = ok(
      await as(DEE).get(
        `/recruitment/applications/${application.id}/decisions`,
      ),
    );
    expect(decisions.data.map((row: { id: string }) => row.id)).toEqual([
      decision.id,
    ]);
    const offer = ok(
      await as(EVE).post('/recruitment/offers').send({
        intent_id: randomUUID(),
        requisition_id: requisition.id,
        application_id: application.id,
        compensation_min: '1200.00',
        compensation_max: '1500.00',
        currency: 'KES',
        start_date: '2027-02-01',
        terms_ref: 'offer-terms',
      }),
    );
    const accept = (ref: string) =>
      as(EVE).post(`/recruitment/offers/${offer.id}/accept`).send({
        intent_id: randomUUID(),
        terms_digest: offer.terms_digest,
        acceptance_evidence_ref: ref,
      });
    expect((await accept('signed letter')).status).toBe(400);
    const deliver = (accepted: boolean, receipt_id?: string) =>
      as(EVE)
        .post(`/recruitment/offers/${offer.id}/deliveries`)
        .send({
          intent_id: randomUUID(),
          channel: 'email',
          accepted,
          ...(receipt_id ? { receipt_id } : {}),
        });
    const failed = ok(await deliver(false));
    expect((await accept(failed.delivery.id)).status).toBe(404);
    expect((await accept(randomUUID())).status).toBe(404);
    const delivered = ok(await deliver(true, 'receipt-1'));
    const evidence = ok(
      await as(EVE).get(`/recruitment/offers/${offer.id}/acceptance-evidence`),
    );
    expect(evidence.data.map((row: { id: string }) => row.id)).toEqual([
      delivered.delivery.id,
    ]);
    const accepted = ok(await accept(delivered.delivery.id));
    expect(accepted.decision_evidence_ref).toBe(delivered.delivery.id);
    const conversion = ok(
      await as(FAY)
        .post(`/recruitment/offers/${offer.id}/conversion`)
        .send({ intent_id: randomUUID() }),
    );
    expect(conversion.employment_id).toBeTruthy();
    expect(w.rows('recruitment_employment_relationships')).toHaveLength(1);
    expect(w.rows('user_roles')).toEqual([]);
  });
});
