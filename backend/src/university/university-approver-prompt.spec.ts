/** Verifier F2 (feature-30 FR-027): the invite-and-name prompt of a school with
 * no named approver reaches the wire through the production error filter.
 */
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { UniversityQualificationPoliciesController } from './university-qualification-policies.controller';
import { UniversityQualificationFactsController } from './university-qualification-facts.controller';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';
import { ids, lifecycleApp } from './university-lifecycles-http.spec-helper';

const root = '/university/governance';
const window = {
  effective_from: '2099-01-01T00:00:00Z',
  effective_to: '2099-02-01T00:00:00Z',
};

const ROUTES = [
  {
    name: 'registration publication',
    path: `${root}/registration-policies/workload/publications`,
    family: 'tertiary.policy.workload',
    body: {
      organization_id: ids.school,
      programme_key: '',
      draft_id: ids.programme,
      intent_id: 'prompt-publication',
      reason: 'Independent review',
      evidence: ['review-one'],
    },
  },
  {
    name: 'research decision',
    path: `${root}/research-decisions/capability-issues`,
    family: 'university.research_capabilities',
    body: {
      organization_id: ids.school,
      subject_user_id: ids.issuer,
      capability: 'research.ethics.approve',
      intent_id: '80000000-0000-4000-8000-000000000009',
      reason: 'Institution recorded its decision',
      evidence: 'Independent review record',
      provenance: 'Institution register, item 1',
      valid_from: '2099-01-02T00:00:00Z',
      valid_to: '2099-02-01T00:00:00Z',
    },
  },
  {
    name: 'qualification policy',
    path: `${root}/qualifications/lecturer_qualification/policies`,
    family: 'lecturer_qualification.policy',
    body: {
      organization_id: ids.school,
      programme_id: ids.programme,
      intent_id: 'prompt-draft',
      version: 1,
      supersedes_id: null,
      codes: ['criterion-one'],
      reason: 'Institution review',
      evidence: [
        { reference: 'minutes', version: '1', recorded_from: 'register' },
      ],
      ...window,
      draft_id: ids.programme,
    },
  },
  {
    name: 'qualification policy draft',
    path: `${root}/qualifications/lecturer_qualification/policies/drafts`,
    family: 'lecturer_qualification.policy',
    body: {
      organization_id: ids.school,
      programme_id: ids.programme,
      intent_id: 'prompt-draft',
      version: 1,
      supersedes_id: null,
      codes: ['criterion-one'],
      reason: 'Institution review',
      evidence: [
        { reference: 'minutes', version: '1', recorded_from: 'register' },
      ],
      ...window,
    },
  },
];

describe('the invite-and-name prompt on the production error envelope', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it.each(ROUTES)('$name', async ({ path, family, body }) => {
    const { app } = await lifecycleApp(
      false,
      [
        UniversityResearchDecisionsController,
        UniversityQualificationPoliciesController,
        UniversityQualificationFactsController,
      ],
      true,
    );
    const response = await request(app.getHttpServer())
      .post(path)
      .send(body)
      .expect(403);
    expect(response.body.error).toMatchObject({
      code: 'APPROVER_NOT_NAMED_YET',
      message:
        'No approver named yet. Invite a person and name them as an approver.',
      details: { family, next_action: 'invite_and_name_approver' },
    });
    await app.close();
  });
});
