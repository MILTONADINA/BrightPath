import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { type INestApplication } from '@nestjs/common';
import { POLICY_FAMILIES as RESEARCH_FAMILIES } from './examination-policies/policy-values.helper';
import { POLICY_FAMILIES as REGISTRATION_FAMILIES } from './registration-policies/policy-contract';
import { values as researchValues } from './examination-policies/policy-test.spec-helper';
import {
  ids,
  lifecycleApp,
  registrationValues,
} from './university-lifecycles-http.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchPoliciesController } from './university-research-policies.controller';
import { UniversityRegistrationPoliciesController } from './university-registration-policies.controller';
import {
  BFF_TEST_HEADERS,
  signedReleaseGate,
} from '../boarding/release-gate.spec-helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-one' }),
}));

// The BFF cookie intake is outside this spec: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: {
    headers: Record<string, string | undefined>;
  }) => request.headers['x-test-channel'] === 'bff',
}));
const start = new Date('2030-01-01T00:00:00Z');
const live = new Date('2030-01-03T00:00:00Z');
let app: INestApplication;
beforeEach(() =>
  jest
    .useFakeTimers({
      doNotFake: [
        'nextTick',
        'setImmediate',
        'setTimeout',
        'clearTimeout',
        'performance',
      ],
    })
    .setSystemTime(start),
);
afterEach(async () => {
  if (app) await app.close();
  jest.useRealTimers();
});

it.each(REGISTRATION_FAMILIES)(
  '%s: real registered controller -> validated command -> named publisher -> current/bound/withdrawal; every route isolates tenant',
  async (family) => {
    const f = await lifecycleApp();
    app = f.app;
    const base = `/university/governance/registration-policies/${family}`;
    const programme = ['section', 'browse', 'waitlist'].includes(family)
      ? 'programme-one'
      : '';
    const draft = {
      organization_id: ids.school,
      programme_key: programme,
      intent_id: 'draft-one',
      reason: 'Institution review',
      evidence: ['minutes-one'],
      effective_from: '2030-01-02T00:00:00Z',
      effective_to: '2031-01-01T00:00:00Z',
      values: registrationValues[family],
    };
    // A one-person school can draft; only the approval step is refused.
    const d = await request(app.getHttpServer())
      .post(`${base}/drafts`)
      .send(draft)
      .expect(200);
    expect(
      routeResponseMismatches(
        UniversityRegistrationPoliciesController,
        'draft',
        d.body,
      ),
    ).toEqual([]);
    const decision = {
      organization_id: ids.school,
      programme_key: programme,
      draft_id: d.body.id,
      intent_id: 'publish-one',
      reason: 'Independent review',
      evidence: ['review-one'],
    };
    const absent = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .set('x-test-actor', ids.publisher)
      .send(decision)
      .expect(403);
    expect(absent.body).toMatchObject({
      code: 'APPROVER_NOT_NAMED_YET',
      next_action: 'invite_and_name_approver',
      family: `tertiary.policy.${family}`,
    });
    f.db.nominate(`tertiary.policy.${family}`);
    f.db.nominate(`tertiary.policy.${family}`, ids.author);
    const self = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .send(decision)
      .expect(403);
    expect(self.body.code).toBe('TERTIARY_POLICY_AUTHORITY_REFUSED');
    const p = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .set('x-test-actor', ids.publisher)
      .send(decision)
      .expect(200);
    expect(p.body).toMatchObject({
      family,
      state: 'published',
      version: 2,
      values: registrationValues[family],
    });
    const replay = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .set('x-test-actor', ids.publisher)
      .send(decision)
      .expect(200);
    expect(replay.body).toEqual(p.body);
    const q = { organization_id: ids.school, programme_key: programme };
    jest.setSystemTime(live);
    const current = await request(app.getHttpServer())
      .get(`${base}/current`)
      .query(q)
      .expect(200);
    expect(current.body).toEqual(p.body);
    const exact = `${base}/versions/${p.body.id}`;
    await request(app.getHttpServer()).get(exact).query(q).expect(200);
    const withdrawal = {
      ...decision,
      base_id: p.body.id,
      draft_id: p.body.id,
      intent_id: 'withdraw-one',
    };
    for (const [path, body] of [
      [`${base}/drafts`, { ...draft, intent_id: 'foreign-draft' }],
      [`${base}/publications`, decision],
      [`${base}/withdrawals`, withdrawal],
    ] as const) {
      const response = await request(app.getHttpServer())
        .post(path)
        .set('x-test-tenant', ids.foreign)
        .set('x-test-actor', ids.publisher)
        .send(body);
      expect(response.status).toBe(404);
    }
    for (const path of [`${base}/current`, exact]) {
      await request(app.getHttpServer())
        .get(path)
        .set('x-test-tenant', ids.foreign)
        .query(q)
        .expect(409);
      await request(app.getHttpServer())
        .get(path)
        .query({ ...q, organization_id: ids.sibling })
        .expect(403);
    }
    await request(app.getHttpServer())
      .post(`${base}/withdrawals`)
      .set('x-test-actor', ids.publisher)
      .send(withdrawal)
      .expect(403);
    const w = await request(app.getHttpServer())
      .post(`${base}/withdrawals`)
      .send(withdrawal)
      .expect(200);
    expect(w.body.state).toBe('withdrawn');
    await request(app.getHttpServer())
      .get(`${base}/current`)
      .query(q)
      .expect(409);
    const retained = await request(app.getHttpServer())
      .get(exact)
      .query(q)
      .expect(200);
    expect(retained.body).toEqual(p.body);
    expect(f.db.tables.tertiary_policy_facts).toHaveLength(3);
    expect(f.db.tables.tertiary_policy_facts[1]).toMatchObject({
      tenant_id: ids.tenant,
      organization_id: ids.school,
      actor_id: ids.publisher,
      family,
      draft_id: d.body.id,
      values: registrationValues[family],
    });
  },
);

it.each(RESEARCH_FAMILIES)(
  '%s: research lifecycle uses real request-scoped approver binding, exact transport and route tenancy',
  async (family) => {
    const f = await lifecycleApp();
    app = f.app;
    const base = `/university/governance/research-policies/${family}`;
    const draft = {
      organization_id: ids.school,
      programme_id: ids.programme,
      intent_id: randomUUID(),
      reason: 'Institution review',
      evidence: [
        { reference: 'minutes-one', provenance: 'institution register' },
      ],
      valid_from: '2030-01-02T00:00:00Z',
      valid_to: '2031-01-01T00:00:00Z',
      values: researchValues[family],
    };
    const d = await request(app.getHttpServer())
      .post(`${base}/drafts`)
      .send(draft)
      .expect(200);
    const decision = { ...draft, draft_id: d.body.id, intent_id: randomUUID() };
    const absent = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .set('x-test-actor', ids.publisher)
      .send(decision)
      .expect(403);
    expect(absent.body).toMatchObject({
      code: 'APPROVER_NOT_NAMED_YET',
      next_action: 'invite_and_name_approver',
      family,
    });
    f.db.nominate(family);
    f.db.nominate(family, ids.author);
    const self = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .send(decision)
      .expect(422);
    expect(self.body.code).toBe('RESEARCH.POLICY.SELF_APPROVAL');
    const p = await request(app.getHttpServer())
      .post(`${base}/publications`)
      .set('x-test-actor', ids.publisher)
      .send(decision)
      .expect(200);
    expect(p.body).toMatchObject({ family, version: 2, state: 'publish' });
    expect(
      routeResponseMismatches(
        UniversityResearchPoliciesController,
        'publish',
        p.body,
      ),
    ).toEqual([]);
    const q = { organization_id: ids.school, programme_id: ids.programme };
    jest.setSystemTime(live);
    const current = await request(app.getHttpServer())
      .get(`${base}/current`)
      .query(q)
      .expect(200);
    expect(current.body).toEqual(p.body);
    const exact = `${base}/versions/${p.body.id}`;
    await request(app.getHttpServer()).get(exact).query(q).expect(200);
    const withdrawal = {
      ...draft,
      expected_head_id: p.body.id,
      intent_id: randomUUID(),
      valid_from: '2030-01-04T00:00:00Z',
    };
    for (const [path, body] of [
      [`${base}/drafts`, { ...draft, intent_id: randomUUID() }],
      [`${base}/publications`, decision],
      [`${base}/withdrawals`, withdrawal],
    ] as const) {
      await request(app.getHttpServer())
        .post(path)
        .set('x-test-tenant', ids.foreign)
        .set('x-test-actor', ids.publisher)
        .send(body)
        .expect(422);
    }
    for (const path of [`${base}/current`, exact]) {
      await request(app.getHttpServer())
        .get(path)
        .set('x-test-tenant', ids.foreign)
        .query(q)
        .expect(422);
      await request(app.getHttpServer())
        .get(path)
        .query({ ...q, organization_id: ids.sibling })
        .expect(403);
    }
    await request(app.getHttpServer())
      .post(`${base}/withdrawals`)
      .set('x-test-actor', ids.publisher)
      .send(withdrawal)
      .expect(422);
    await request(app.getHttpServer())
      .post(`${base}/withdrawals`)
      .send(withdrawal)
      .expect(200);
    jest.setSystemTime(new Date('2030-01-04T00:00:00Z'));
    await request(app.getHttpServer())
      .get(`${base}/current`)
      .query(q)
      .expect(422);
    const retained = await request(app.getHttpServer())
      .get(exact)
      .query(q)
      .expect(200);
    expect(retained.body).toEqual(p.body);
    expect(f.db.tables.research_policy_events).toHaveLength(3);
    expect(f.db.tables.research_policy_events[1]).toMatchObject({
      tenant_id: ids.tenant,
      organization_id: ids.school,
      programme_id: ids.programme,
      actor_id: ids.publisher,
      draft_id: d.body.id,
      evidence: draft.evidence,
    });
    expect(f.db.query.mock.calls[0].slice(1)).toEqual([
      ids.tenant,
      ids.school,
      ids.programme,
    ]);
  },
);

it('rejects forged authority, unknown families, invalid dates, excess evidence and malformed exact ids before writes', async () => {
  const f = await lifecycleApp();
  app = f.app;
  const base = '/university/governance/registration-policies/workload';
  const body = {
    organization_id: ids.school,
    programme_key: '',
    intent_id: 'draft-one',
    reason: 'Review',
    evidence: ['minutes-one'],
    effective_from: '2030-01-02T00:00:00Z',
    effective_to: '2031-01-01T00:00:00Z',
    values: registrationValues.workload,
  };
  for (const bad of [
    { ...body, tenant_id: ids.foreign },
    { ...body, actor_id: ids.publisher },
    { ...body, effective_from: 'invalid' },
    { ...body, evidence: Array.from({ length: 101 }, () => 'item') },
  ])
    await request(app.getHttpServer())
      .post(`${base}/drafts`)
      .send(bad)
      .expect(400);
  await request(app.getHttpServer())
    .post('/university/governance/registration-policies/unknown/drafts')
    .send(body)
    .expect(400);
  await request(app.getHttpServer())
    .get(`${base}/versions/not-a-uuid`)
    .query({ organization_id: ids.school, programme_key: '' })
    .expect(400);
  expect(f.db.tables.tertiary_policy_facts ?? []).toHaveLength(0);
});

it('the real release guard and compiled catalogue refuse every new handler before any lifecycle write', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    // The authority gate decides, under a signed manifest that omits them all.
    const gate = signedReleaseGate(
      [
        UniversityResearchPoliciesController,
        UniversityRegistrationPoliciesController,
      ],
      ids.tenant,
      ids.school,
    );
    gate.omit(...gate.bindings);
    const f = await lifecycleApp(true, [], false, gate);
    app = f.app;
    const deny = jest.spyOn(f.module.get(ReleaseAuthorityGate), 'deny');
    for (const group of ['registration-policies', 'research-policies']) {
      const base = `/api/v1/university/governance/${group}/workload`;
      for (const action of ['drafts', 'publications', 'withdrawals']) {
        const result = await request(app.getHttpServer())
          .post(`${base}/${action}`)
          .set(BFF_TEST_HEADERS)
          .send({});
        expect(result.status).toBe(503);
        expect(result.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      }
      for (const action of ['current', `versions/${ids.programme}`]) {
        const result = await request(app.getHttpServer())
          .get(`${base}/${action}`)
          .set(BFF_TEST_HEADERS);
        expect(result.status).toBe(503);
        expect(result.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      }
    }
    expect(gate.bindings).toHaveLength(10);
    expect(deny.mock.calls).toEqual(gate.bindings.map(() => ['NOT_ENABLED']));
    expect(f.db.tables.tertiary_policy_facts ?? []).toHaveLength(0);
    expect(f.db.tables.research_policy_events ?? []).toHaveLength(0);
    expect(f.admission.admittedOperationIds).not.toHaveBeenCalled();
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
