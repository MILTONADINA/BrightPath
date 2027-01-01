/**
 * Feature 32 (PROVISIONAL, b0101): every recruitment write reads the live grant
 * and second factor again after the school's grant lock, writes nothing when
 * either ended while it waited, frees its key, and answers a replay only to its
 * author under the same read. Also the two picker reads' refusals.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  OTHER_TENANT,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { RecruitmentAppealsController } from './recruitment-appeals.controller';
import { RecruitmentApplicationVersionsController } from './recruitment-application-versions.controller';
import { RecruitmentApplicationsController } from './recruitment-applications.controller';
import { RecruitmentAssessmentsController } from './recruitment-assessments.controller';
import { RecruitmentChecksController } from './recruitment-checks.controller';
import { RecruitmentConversionController } from './recruitment-conversion.controller';
import { RecruitmentDecisionsController } from './recruitment-decisions.controller';
import { RecruitmentDeliveriesController } from './recruitment-deliveries.controller';
import { RecruitmentOffersController } from './recruitment-offers.controller';
import { RecruitmentPoliciesController } from './recruitment-policies.controller';
import { RecruitmentRequisitionsController } from './recruitment-requisitions.controller';
import {
  lastRefusal,
  person,
  recruitmentWorld,
  serveRecruitment,
  staffRow,
  type World,
} from './recruitment-route-world.spec-helper';

jest.setTimeout(120_000);

const ME = person(21);
const OTHER = person(22);
const REQ = '40000000-0000-4000-8000-000000000001';
const APP = '40000000-0000-4000-8000-000000000002';
const OFFER = '40000000-0000-4000-8000-000000000003';
const ACCEPTED = '40000000-0000-4000-8000-000000000004';
const CHECK = '40000000-0000-4000-8000-000000000005';
const DISPUTED = '40000000-0000-4000-8000-000000000006';
const DECISION = '40000000-0000-4000-8000-000000000007';
const DELIVERY = '40000000-0000-4000-8000-000000000008';
const DRAFT = '40000000-0000-4000-8000-000000000009';
const POLICY = '40000000-0000-4000-8000-000000000010';
const NEW_APP = '40000000-0000-4000-8000-000000000011';
const TERMS = 'b'.repeat(64);

const own = (row: Row): Row => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  ...row,
});

const requisition = (id: string, status: string): Row =>
  own({
    id,
    status,
    revision: 1,
    version_no: 1,
    purpose: 'Teach',
    essential_criteria: ['Maths'],
    location: 'Campus',
    terms_ref: 'terms',
    compensation_min: '10.00',
    compensation_max: '20.00',
    currency: 'KES',
    reviewer_ids: [ME],
    conflict_declarations: [],
    outreach_channels: ['school_website'],
    created_by_user_id: OTHER,
    policy_version_no: 1,
    published_at: null,
  });

const application = (id: string): Row =>
  own({
    id,
    requisition_id: REQ,
    requisition_revision: 1,
    version: 1,
    status: 'submitted',
    fields: { full_name: 'Gil' },
    submitted_by_user_id: OTHER,
    submitted_at: new Date(),
  });

const offer = (id: string, application_id: string, state: string): Row =>
  own({
    id,
    requisition_id: REQ,
    application_id,
    version_no: 1,
    compensation_min: '10.00',
    compensation_max: '20.00',
    currency: 'KES',
    start_date: new Date('2027-02-01'),
    terms_ref: 'terms',
    terms_digest: TERMS,
    state,
    decision_evidence_ref: null,
    decided_at: null,
    issued_at: new Date(),
  });

const check = (id: string, dispute_state: string): Row =>
  own({
    id,
    application_id: APP,
    kind: 'reference',
    basis: 'consent',
    source_ref: 'source',
    verified_source: true,
    relevance_note: 'note',
    dispute_state,
    audience: 'restricted',
    recorded_at: new Date(),
  });

const seed = (): World => {
  const w = recruitmentWorld({
    profiles: [staffRow(ME, 'Me'), staffRow(OTHER, 'Other')],
    recruitment_policy_versions: [
      own({
        id: POLICY,
        version_no: 1,
        policy_reference: 'p1',
        required_application_fields: ['full_name'],
        status: 'draft',
        created_by_user_id: OTHER,
        created_at: new Date(),
      }),
    ],
    recruitment_requisitions: [
      requisition(REQ, 'published'),
      requisition(DRAFT, 'draft'),
    ],
    recruitment_applications: [application(APP), application(NEW_APP)],
    recruitment_offers: [
      offer(OFFER, APP, 'issued'),
      offer(ACCEPTED, APP, 'accepted'),
    ],
    recruitment_offer_deliveries: [
      own({
        id: DELIVERY,
        offer_id: OFFER,
        channel: 'email',
        state: 'delivered',
        receipt_id: 'r1',
        recorded_at: new Date(),
      }),
    ],
    recruitment_checks: [check(CHECK, 'none'), check(DISPUTED, 'open')],
    recruitment_decisions: [
      own({
        id: DECISION,
        application_id: APP,
        application_version: 1,
        criteria_revision: 1,
        evidence_digest: 'c'.repeat(64),
        outcome: 'proceed',
        reasons: ['ok'],
        recorded_at: new Date(),
      }),
    ],
  });
  w.grant({ principal_id: ME, role: 'teacher' });
  w.session.sub = ME;
  return w;
};

interface Write {
  name: string;
  capability: string;
  path: string;
  body: (w: World, app: INestApplication) => Promise<Row> | Row;
  needsFactor?: boolean;
}

const decisionBody = async (_w: World, app: INestApplication) => {
  const packet = await request(app.getHttpServer()).get(
    `/recruitment/applications/${NEW_APP}/packet`,
  );
  return {
    application_version: 1,
    criteria_revision: 1,
    evidence_digest: packet.body.evidence_digest as string,
    outcome: 'proceed',
    reasons: ['Meets the criteria'],
  };
};

const WRITES: Write[] = [
  {
    name: 'application submit',
    capability: 'recruitment.application.review',
    path: `/recruitment/requisitions/${REQ}/applications`,
    body: () => ({ fields: { full_name: 'Hana' } }),
  },
  {
    name: 'application correction',
    capability: 'recruitment.application.review',
    path: `/recruitment/applications/${APP}/corrections`,
    body: () => ({ expected_version: 1, fields: { full_name: 'Gil B' } }),
  },
  {
    name: 'application withdrawal',
    capability: 'recruitment.application.review',
    path: `/recruitment/applications/${APP}/withdrawals`,
    body: () => ({}),
  },
  {
    name: 'assessment',
    capability: 'recruitment.interview.score',
    path: `/recruitment/applications/${APP}/assessments`,
    body: () => ({ criterion_version: 1, scores: { Maths: 3 } }),
  },
  {
    name: 'accommodation',
    capability: 'recruitment.interview.score',
    path: `/recruitment/applications/${APP}/accommodations`,
    body: () => ({ note: 'A quiet room' }),
  },
  {
    name: 'check record',
    capability: 'recruitment.check.manage',
    path: `/recruitment/applications/${APP}/checks`,
    body: () => ({
      kind: 'reference',
      basis: 'consent',
      source_ref: 'source',
      verified_source: true,
      relevance_note: 'relevant',
    }),
  },
  {
    name: 'check dispute',
    capability: 'recruitment.check.manage',
    path: `/recruitment/applications/${APP}/checks/${CHECK}/disputes`,
    body: () => ({}),
  },
  {
    name: 'check dispute resolution',
    capability: 'recruitment.check.manage',
    path: `/recruitment/applications/${APP}/checks/${DISPUTED}/dispute-resolutions`,
    body: () => ({ outcome: 'allow' }),
  },
  {
    name: 'appeal',
    capability: 'recruitment.application.review',
    path: `/recruitment/decisions/${DECISION}/appeals`,
    body: () => ({ kind: 'appeal', statement: 'Please look again' }),
  },
  {
    name: 'decision',
    capability: 'recruitment.decision.record',
    path: `/recruitment/applications/${NEW_APP}/decisions`,
    body: decisionBody,
    needsFactor: true,
  },
  {
    name: 'offer issue',
    capability: 'recruitment.offer.issue',
    path: '/recruitment/offers',
    body: () => ({
      requisition_id: REQ,
      application_id: NEW_APP,
      compensation_min: '10.00',
      compensation_max: '20.00',
      currency: 'KES',
      start_date: '2027-02-01',
      terms_ref: 'terms',
    }),
    needsFactor: true,
  },
  {
    name: 'offer acceptance',
    capability: 'recruitment.offer.issue',
    path: `/recruitment/offers/${OFFER}/accept`,
    body: () => ({ terms_digest: TERMS, acceptance_evidence_ref: DELIVERY }),
    needsFactor: true,
  },
  {
    name: 'offer rejection',
    capability: 'recruitment.offer.issue',
    path: `/recruitment/offers/${OFFER}/reject`,
    body: () => ({}),
    needsFactor: true,
  },
  {
    name: 'offer withdrawal',
    capability: 'recruitment.offer.withdraw',
    path: `/recruitment/offers/${OFFER}/withdraw`,
    body: () => ({}),
    needsFactor: true,
  },
  {
    name: 'offer delivery',
    capability: 'recruitment.offer.issue',
    path: `/recruitment/offers/${OFFER}/deliveries`,
    body: () => ({ channel: 'email', accepted: true, receipt_id: 'r2' }),
    needsFactor: true,
  },
  {
    name: 'conversion',
    capability: 'recruitment.conversion.complete',
    path: `/recruitment/offers/${ACCEPTED}/conversion`,
    body: () => ({}),
    needsFactor: true,
  },
  {
    name: 'conversion abandonment',
    capability: 'recruitment.conversion.complete',
    path: `/recruitment/offers/${ACCEPTED}/conversion/abandon`,
    body: () => ({}),
    needsFactor: true,
  },
  {
    name: 'policy publication',
    capability: 'recruitment.policy.manage',
    path: `/recruitment/policies/${POLICY}/publish`,
    body: () => ({}),
    needsFactor: true,
  },
  {
    name: 'requisition publication',
    capability: 'recruitment.requisition.publish',
    path: `/recruitment/requisitions/${DRAFT}/publish`,
    body: (w) => {
      // A requisition publishes only under a published policy.
      w.rows('recruitment_policy_versions')[0].status = 'published';
      return { reviewed_revision: 1 };
    },
    needsFactor: true,
  },
];

const stored = (w: World) =>
  JSON.stringify(
    [
      'recruitment_policy_versions',
      'recruitment_requisitions',
      'recruitment_applications',
      'recruitment_application_intents',
      'recruitment_application_versions',
      'recruitment_assessments',
      'recruitment_accommodations',
      'recruitment_checks',
      'recruitment_check_intents',
      'recruitment_appeals',
      'recruitment_decisions',
      'recruitment_offers',
      'recruitment_offer_deliveries',
      'recruitment_offer_operation_intents',
      'recruitment_employment_relationships',
      'recruitment_employment_conversions',
      'recruitment_policy_intents',
      'recruitment_operation_intents',
    ].map((name) => w.rows(name)),
  );

describe('recruitment writes read the live grant after the lock', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const open = async (write: Write) => {
    const w = seed();
    const grant = w.named(write.capability, { principal_id: ME });
    // The packet read of the decision body needs its own grant.
    w.named('recruitment.application.review', { principal_id: ME });
    app = await serveRecruitment(w);
    const body = { intent_id: randomUUID(), ...(await write.body(w, app)) };
    const send = () =>
      request(app!.getHttpServer()).post(write.path).send(body);
    return { w, grant, send };
  };

  const cases = WRITES.flatMap((write) => [
    [write.name, 'the grant', write] as const,
    ...(write.needsFactor
      ? [[write.name, 'the second factor', write] as const]
      : []),
  ]);

  it.each(cases)(
    '%s writes nothing when %s ends during the lock wait, and frees the key',
    async (_name, lost, write) => {
      const { w, grant, send } = await open(write);
      // The appeals and application grants are one capability: revoke both.
      const held = w
        .rows('access_grants')
        .filter(
          (row) =>
            row.principal_id === ME &&
            (row.operations as string[]).includes(write.capability),
        );
      const before = stored(w);
      w.onNextLock(() => {
        if (lost === 'the grant') held.forEach((row) => w.revoke(row));
        else w.session.elevated = false;
      });
      lastRefusal.error = undefined;
      const refused = await send();
      expect(refused.status).toBe(403);
      expect(
        (lastRefusal.error as { provenNoEffect?: boolean }).provenNoEffect,
      ).toBe(true);
      expect(stored(w)).toBe(before);
      w.rows('access_grant_revocations').length = 0;
      w.session.elevated = true;
      const again = await send();
      expect(again.status < 300 ? 'ok' : again.text).toBe('ok');
      expect(grant).toBeDefined();
    },
  );

  // FR-001: a conversion is reconciled by any current holder (next test).
  const OWN = WRITES.filter((write) => !write.name.startsWith('conversion'));

  it.each(OWN.map((write) => [write.name, write] as const))(
    '%s refuses its stored answer to another person',
    async (_name, write) => {
      const { w, send } = await open(write);
      expect((await send()).status).toBeLessThan(300);
      const after = stored(w);
      w.grant({ principal_id: OTHER, role: 'teacher' });
      w.named(write.capability, { principal_id: OTHER });
      w.session.sub = OTHER;
      expect((await send()).status).toBeGreaterThanOrEqual(400);
      expect(stored(w)).toBe(after);
    },
  );

  it('reconciles a conversion to another holder, and to nobody else', async () => {
    const write = WRITES.find((entry) => entry.name === 'conversion')!;
    const { w, send } = await open(write);
    expect((await send()).status).toBeLessThan(300);
    const after = stored(w);
    w.grant({ principal_id: OTHER, role: 'teacher' });
    w.session.sub = OTHER;
    expect((await send()).status).toBe(403);
    w.named(write.capability, { principal_id: OTHER });
    expect((await send()).status).toBeLessThan(300);
    expect(stored(w)).toBe(after);
  });
});

describe('the answer from the idempotency store', () => {
  const CONTROLLERS = [
    RecruitmentAppealsController,
    RecruitmentApplicationVersionsController,
    RecruitmentApplicationsController,
    RecruitmentAssessmentsController,
    RecruitmentChecksController,
    RecruitmentConversionController,
    RecruitmentDecisionsController,
    RecruitmentDeliveriesController,
    RecruitmentOffersController,
  ];
  const publishers = [
    RecruitmentPoliciesController.prototype.publish,
    RecruitmentRequisitionsController.prototype.publish,
  ];
  const viewOf = (handler: object) =>
    Reflect.getMetadata('idempotency:replay-view', handler) as
      ((...args: unknown[]) => Promise<unknown>) | undefined;

  it('is projected on every recruitment write', () => {
    const handlers = CONTROLLERS.flatMap((controller) =>
      Object.getOwnPropertyNames(controller.prototype)
        .map(
          (name) =>
            (controller.prototype as unknown as Record<string, object>)[name],
        )
        // POST is RequestMethod 1.
        .filter((handler) => Reflect.getMetadata('method', handler) === 1),
    );
    expect(handlers.length).toBeGreaterThan(14);
    for (const handler of [...handlers, ...publishers]) {
      expect(viewOf(handler)).toBeDefined();
    }
  });

  it('goes only to the author while the grant still holds', async () => {
    const w = seed();
    const grant = w.named('recruitment.decision.record', {
      principal_id: ME,
    });
    const intent_id = randomUUID();
    w.rows('recruitment_decisions').push(
      own({ id: randomUUID(), intent_id, reviewer_user_id: ME }),
    );
    const view = viewOf(RecruitmentDecisionsController.prototype.record)!;
    const answer = (sub: string) =>
      view(w.db, TENANT, 'cached', {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { sub, tenant_id: TENANT, sessionId: 'session-1' },
            organizationScope: {
              tenantWide: false,
              organizationIds: [SCHOOL],
            },
            body: { intent_id },
          }),
        }),
      } as unknown as ExecutionContext);
    await expect(answer(ME)).resolves.toBe('cached');
    await expect(answer(OTHER)).rejects.toThrow();
    w.session.elevated = false;
    await expect(answer(ME)).rejects.toThrow();
    w.session.elevated = true;
    w.revoke(grant);
    await expect(answer(ME)).rejects.toThrow();
  });
});

describe('acceptance evidence', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it.each([
    ['another offer', { offer_id: ACCEPTED }],
    ['another school', { organization_id: SIBLING }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
    ['a failed delivery', { state: 'failed' }],
    ['a delivery with no receipt', { receipt_id: null }],
  ])('refuses %s and leaves the offer issued', async (_what, change) => {
    const w = seed();
    w.named('recruitment.offer.issue', { principal_id: ME });
    Object.assign(w.rows('recruitment_offer_deliveries')[0], change);
    app = await serveRecruitment(w);
    const response = await request(app.getHttpServer())
      .post(`/recruitment/offers/${OFFER}/accept`)
      .send({
        intent_id: randomUUID(),
        terms_digest: TERMS,
        acceptance_evidence_ref: DELIVERY,
      });
    expect(response.status).toBe(404);
    expect(w.rows('recruitment_offers')[0].state).toBe('issued');
    expect(w.rows('recruitment_offer_operation_intents')).toEqual([]);
  });
});

describe.each([
  [
    'decisions',
    'recruitment.application.review',
    `/recruitment/applications/${APP}/decisions`,
    false,
  ],
  [
    'acceptance evidence',
    'recruitment.offer.issue',
    `/recruitment/offers/${OFFER}/acceptance-evidence`,
    true,
  ],
])('the %s picker read', (_name, capability, path, needsFactor) => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  const read = async (w: World, query = '') => {
    app = await serveRecruitment(w);
    return request(app.getHttpServer()).get(`${path}${query}`);
  };
  const holder = () => {
    const w = seed();
    w.named(capability, { principal_id: ME });
    return w;
  };

  it('lists the record for a holder of only that grant, by bounded page', async () => {
    const page = await read(holder(), '?limit=1');
    expect(page.status).toBe(200);
    expect(page.body.data).toHaveLength(1);
    for (const hidden of ['reasons', 'evidence_digest', 'reviewer_user_id'])
      expect(page.body.data[0]).not.toHaveProperty(hidden);
    await app?.close();
    expect((await read(holder(), '?limit=101')).status).toBe(400);
  });

  it.each(refusals(capability))('refuses %s', async (_who, arrange) => {
    const w = seed();
    // The refusal rows are made for the shared person of the helper.
    w.rows('profiles').push(
      staffRow('30000000-0000-4000-8000-000000000001', 'Pat'),
    );
    w.session.sub = '30000000-0000-4000-8000-000000000001';
    arrange(w);
    expect([403, 404]).toContain((await read(w)).status);
  });

  it('refuses a support session', async () => {
    const w = holder();
    w.session.actorSub = '30000000-0000-4000-8000-0000000000ff';
    expect((await read(w)).status).toBe(403);
  });

  it('refuses a lost second factor where the capability requires one', async () => {
    const w = holder();
    w.session.elevated = false;
    expect((await read(w)).status).toBe(needsFactor ? 403 : 200);
  });
});
