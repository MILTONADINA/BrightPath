import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentDecisionService } from './employment-decision.service';
import {
  EmploymentDecisionCommitDto,
  EmploymentResponseSubmitDto,
  EmploymentResponseWaiverDto,
} from './dto/employment-decision.dto';
import {
  EMPLOYMENT_DECISION_EFFECT,
  missingDecisionGates,
  parseDecisionPolicyRules,
} from './employment-decision.rules';
import { EMPLOYMENT_TRANSITION_TYPES } from './employment-transition.rules';
import { EMPLOYMENT_CASE_EVENT_KINDS } from './employment-complaint-case.rules';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const SUBJECT_USER = '33333333-0000-4333-8333-333333333333';
const DECIDER = '44444444-4444-4444-8444-444444444444';
const DECIDER_STAFF = '44444444-0000-4444-8444-444444444444';
const OFFICER = '55555555-5555-4555-8555-555555555555';
const INVESTIGATOR_STAFF = '66666666-6666-4666-8666-666666666666';
const FINDING = 'f1111111-1111-4111-8111-111111111111';
const COMPLAINT = 'c1111111-1111-4111-8111-111111111111';
const POLICY = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};

interface World {
  policy?: { id: string; rules: unknown } | null;
  roles?: Array<{ role: string; organization_id: string | null }>;
  finding?: Record<string, unknown> | null;
  correction?: unknown;
  response?: unknown;
  waiver?: unknown;
  events?: Array<{ event_kind: string }>;
  investigatorStaff?: string;
  replay?: unknown;
}

function build(world: World = {}) {
  const tx = {
    staff: {
      findFirst: jest.fn(({ where }) => {
        if (where.id === SUBJECT) {
          const isSubject =
            where.user_id === undefined || where.user_id === SUBJECT_USER;
          return Promise.resolve(
            isSubject ? { id: SUBJECT, organization_id: ORG } : null,
          );
        }
        return Promise.resolve(
          where.user_id === DECIDER ? { id: DECIDER_STAFF } : null,
        );
      }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          world.roles ?? [{ role: 'admin', organization_id: ORG }],
        ),
    },
    employment_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          world.policy === undefined
            ? { id: POLICY, rules: { required_reviews: ['legal'] } }
            : world.policy,
        ),
    },
    employment_findings: {
      findFirst: jest.fn(({ where }) => {
        if (where.staff_id && !where.id && !where.supersedes_finding_id) {
          return Promise.resolve(null);
        }
        return Promise.resolve(
          where.supersedes_finding_id
            ? (world.correction ?? null)
            : world.finding === undefined
              ? {
                  id: FINDING,
                  outcome: 'upheld',
                  finding_officer_id: OFFICER,
                  complaint_id: COMPLAINT,
                }
              : world.finding,
        );
      }),
    },
    employment_redundancy_proposals: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    employment_complaints: {
      findFirst: jest.fn().mockResolvedValue({
        id: COMPLAINT,
        complainant_staff_id: 'other-staff',
      }),
    },
    employment_case_roles: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'role-1',
        complaint_id: COMPLAINT,
        principal_id: DECIDER,
        role: 'decision_maker',
        created_at: new Date(),
        revoked_at: null,
      }),
    },
    employment_investigations: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.staff_id
            ? null
            : {
                investigator_staff_id:
                  world.investigatorStaff ?? INVESTIGATOR_STAFF,
              },
        ),
      ),
    },
    employment_complaint_events: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          world.events ?? [
            { event_kind: 'routed' },
            { event_kind: 'investigation_opened' },
          ],
        ),
      create: jest.fn().mockResolvedValue({}),
    },
    employment_responses: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          world.response === undefined ? { id: 'response-1' } : world.response,
        ),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'response-new', ...data }),
      ),
    },
    employment_response_waivers: {
      findFirst: jest.fn().mockResolvedValue(world.waiver ?? null),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'waiver-new', ...data }),
      ),
    },
    employment_decisions: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(where.intent_id ? (world.replay ?? null) : null),
      ),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'decision-1', ...data }),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentDecisionService(prisma), tx };
}

function commitDto(over: Record<string, unknown> = {}) {
  return Object.assign(new EmploymentDecisionCommitDto(), {
    intent_id: INTENT,
    decision_kind: 'sanction',
    finding_id: FINDING,
    jurisdiction: 'KE',
    reasons_ref: 'reasons-1',
    effective_at: '2026-12-01T09:00:00.000Z',
    reviews: [{ review_kind: 'legal', review_ref: 'legal-review-1' }],
    ...over,
  });
}

async function missingGatesOf(promise: Promise<unknown>): Promise<string[]> {
  try {
    await promise;
  } catch (error: any) {
    return error.getResponse().details.missing_gates;
  }
  throw new Error('expected the decision to be refused');
}

describe('FR-006 a high-impact decision is committed only through the approved human process', () => {
  it('commits a human-chosen sanction when every gate is met and ends no employment', async () => {
    const { service, tx } = build();
    const result = await service.commit(
      SUBJECT,
      TENANT,
      SCOPE,
      commitDto(),
      DECIDER,
    );
    expect(result.effect).toEqual(EMPLOYMENT_DECISION_EFFECT);
    const data = tx.employment_decisions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      decision_kind: 'sanction',
      response_id: 'response-1',
      waiver_id: null,
      policy_version_id: POLICY,
      decided_by: DECIDER,
      complaint_id: COMPLAINT,
    });
    expect(Object.keys(data.gates).sort()).toEqual(
      [
        'authority_checked_at',
        'finding_id',
        'policy_version_id',
        'response_id',
        'reviews',
      ].sort(),
    );
    expect(tx.employment_complaint_events.create).toHaveBeenCalledTimes(1);
    expect(
      tx.employment_complaint_events.create.mock.calls[0][0].data.event_kind,
    ).toBe('decision_recorded');
  });

  it('refuses with every missing gate enumerated and writes nothing', async () => {
    const { service, tx } = build({
      policy: null,
      roles: [],
      response: null,
      events: [{ event_kind: 'routed' }],
    });
    const missing = await missingGatesOf(
      service.commit(
        SUBJECT,
        TENANT,
        SCOPE,
        commitDto({ reviews: [] }),
        DECIDER,
      ),
    );
    expect(missing).toEqual([
      'decision_policy_published',
      'decider_authority_current',
      'employee_response_or_waiver',
      'case_investigation_opened',
    ]);
    expect(tx.employment_decisions.create).not.toHaveBeenCalled();
    expect(tx.employment_complaint_events.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('blocks a stale decider: authority is re-read at effect time, not trusted from the guard', async () => {
    const { service, tx } = build({
      roles: [{ role: 'admin', organization_id: 'other-school' }],
    });
    const missing = await missingGatesOf(
      service.commit(SUBJECT, TENANT, SCOPE, commitDto(), DECIDER),
    );
    expect(missing).toEqual(['decider_authority_current']);
    expect(tx.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: DECIDER, tenant_id: TENANT },
      }),
    );
  });

  it('blocks the finding officer or the investigator from deciding (FR-020 conflict)', async () => {
    const asOfficer = build({
      finding: {
        id: FINDING,
        outcome: 'upheld',
        finding_officer_id: DECIDER,
        complaint_id: COMPLAINT,
      },
    });
    expect(
      await missingGatesOf(
        asOfficer.service.commit(SUBJECT, TENANT, SCOPE, commitDto(), DECIDER),
      ),
    ).toEqual(['decider_independent']);
    const asInvestigator = build({ investigatorStaff: DECIDER_STAFF });
    expect(
      await missingGatesOf(
        asInvestigator.service.commit(
          SUBJECT,
          TENANT,
          SCOPE,
          commitDto(),
          DECIDER,
        ),
      ),
    ).toEqual(['decider_independent']);
  });

  it('blocks on an unresolved required review named by the published policy', async () => {
    const { service } = build();
    expect(
      await missingGatesOf(
        service.commit(
          SUBJECT,
          TENANT,
          SCOPE,
          commitDto({ reviews: [] }),
          DECIDER,
        ),
      ),
    ).toEqual(['required_reviews_resolved']);
  });

  it('blocks without a recorded finding, on a not-upheld finding and on a superseded finding', async () => {
    expect(
      await missingGatesOf(
        build({ finding: null }).service.commit(
          SUBJECT,
          TENANT,
          SCOPE,
          commitDto(),
          DECIDER,
        ),
      ),
    ).toEqual(expect.arrayContaining(['finding_recorded']));
    const notUpheld = build({
      finding: {
        id: FINDING,
        outcome: 'not_upheld',
        finding_officer_id: OFFICER,
        complaint_id: null,
      },
    });
    expect(
      await missingGatesOf(
        notUpheld.service.commit(SUBJECT, TENANT, SCOPE, commitDto(), DECIDER),
      ),
    ).toEqual(['finding_upheld']);
    const superseded = build({ correction: { id: 'newer' } });
    expect(
      await missingGatesOf(
        superseded.service.commit(SUBJECT, TENANT, SCOPE, commitDto(), DECIDER),
      ),
    ).toEqual(['finding_current']);
  });

  it('treats an unparseable policy as no policy (fail closed, FR-022)', () => {
    expect(parseDecisionPolicyRules({ required_reviews: 'legal' })).toBeNull();
    expect(parseDecisionPolicyRules([])).toBeNull();
    expect(parseDecisionPolicyRules({})).toEqual({
      responseWaiverStep: false,
      requiredReviews: [],
    });
  });

  it('replays the same intent without a second write and refuses reuse for a different decision', async () => {
    const stored = {
      id: 'decision-1',
      staff_id: SUBJECT,
      decision_kind: 'sanction',
      finding_id: FINDING,
      redundancy_proposal_id: null,
    };
    const same = build({ replay: stored });
    await expect(
      same.service.commit(SUBJECT, TENANT, SCOPE, commitDto(), DECIDER),
    ).resolves.toMatchObject({ decision: stored });
    expect(same.tx.employment_decisions.create).not.toHaveBeenCalled();
    await expect(
      build({ replay: stored }).service.commit(
        SUBJECT,
        TENANT,
        SCOPE,
        commitDto({ decision_kind: 'dismissal' }),
        DECIDER,
      ),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });
  });

  it('keeps dismissal out of the exit transition types: a decision never ends employment itself', () => {
    expect(EMPLOYMENT_TRANSITION_TYPES as readonly string[]).not.toContain(
      'dismissal',
    );
    expect(EMPLOYMENT_DECISION_EFFECT.employmentEnded).toBe(false);
  });
});

describe('US-16.3 a category, allegation or absence cannot select or authorize a decision', () => {
  it('rejects category, score and absence fields at the validation boundary', async () => {
    const dto = plainToInstance(EmploymentDecisionCommitDto, {
      ...commitDto(),
      complaint_category: 'conduct_concern',
      model_score: 0.97,
      absence_days: 30,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual(
      ['absence_days', 'complaint_category', 'model_score'].sort(),
    );
  });

  it('requires the human to name the decision kind', async () => {
    const dto = plainToInstance(EmploymentDecisionCommitDto, {
      ...commitDto(),
      decision_kind: undefined,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('decision_kind');
  });

  it('refuses a dismissal with no employee response and preserves the case evidence', async () => {
    const { service, tx } = build({ response: null });
    const missing = await missingGatesOf(
      service.commit(
        SUBJECT,
        TENANT,
        SCOPE,
        commitDto({ decision_kind: 'dismissal' }),
        DECIDER,
      ),
    );
    expect(missing).toEqual(['employee_response_or_waiver']);
    expect(tx.employment_decisions.create).not.toHaveBeenCalled();
  });

  it('a redundancy needs a proposal, never a finding category', () => {
    expect(
      missingDecisionGates({
        kind: 'redundancy',
        policyRules: { responseWaiverStep: false, requiredReviews: [] },
        authorityCurrent: true,
        deciderConflicted: false,
        finding: { upheld: true, current: true },
        proposalRecorded: false,
        responseOrWaiverRecorded: true,
        providedReviewKinds: [],
        caseInvestigationOpened: null,
      }),
    ).toEqual(['redundancy_proposal_recorded']);
  });

  it('lets only the subject record a response; anyone else is not found', async () => {
    const { service, tx } = build();
    const dto = Object.assign(new EmploymentResponseSubmitDto(), {
      intent_id: INTENT,
      response_kind: 'accommodation_request',
      finding_id: FINDING,
      response_ref: 'response-ref-1',
    });
    await expect(
      service.submitResponse(SUBJECT, TENANT, dto, DECIDER),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.RECORD.NOT_FOUND' },
    });
    tx.employment_responses.findFirst.mockResolvedValue(null);
    await service.submitResponse(SUBJECT, TENANT, dto, SUBJECT_USER);
    expect(tx.employment_responses.create.mock.calls[0][0].data).toMatchObject({
      staff_id: SUBJECT,
      submitted_by: SUBJECT_USER,
      response_kind: 'accommodation_request',
    });
  });

  it('refuses a waiver unless the bound policy defines a waiver step: silence is never a waiver', async () => {
    const dto = Object.assign(new EmploymentResponseWaiverDto(), {
      intent_id: INTENT,
      finding_id: FINDING,
      jurisdiction: 'KE',
      reason_ref: 'waiver-reason-1',
    });
    const none = build();
    await expect(
      none.service.recordWaiver(SUBJECT, TENANT, SCOPE, dto, DECIDER),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.WAIVER.NOT_DEFINED' },
    });
    expect(none.tx.employment_response_waivers.create).not.toHaveBeenCalled();
    const defined = build({
      policy: { id: POLICY, rules: { response_waiver_step: true } },
    });
    await defined.service.recordWaiver(SUBJECT, TENANT, SCOPE, dto, DECIDER);
    expect(
      defined.tx.employment_response_waivers.create.mock.calls[0][0].data,
    ).toMatchObject({
      policy_version_id: POLICY,
      waived_by: DECIDER,
    });
  });
});

describe('the decision-gate case-event read is bounded by the closed event-kind set', () => {
  it('commit reads at most one event per kind (take = kind count)', async () => {
    const { service, tx } = build();
    await service.commit(SUBJECT, TENANT, SCOPE, commitDto(), DECIDER);
    const args = tx.employment_complaint_events.findMany.mock.calls[0][0];
    expect(args.take).toBe(EMPLOYMENT_CASE_EVENT_KINDS.length);
    expect(args.take).toBeGreaterThan(0);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      complaint_id: COMPLAINT,
    });
  });
});

describe('feature 16 decision rows (US-16.3)', () => {
  it('feature 16 BP-EMPLOYMENT-DECIDE-001 FR-006: a high-impact decision commits only through the published human process; a finding or category never selects the sanction, and stale authority, a missing employee response or an unresolved required review each block it with no write, so case evidence stays as it was', async () => {
    // The human names the decision; a category, score or absence is refused.
    const withCategory = await validate(
      plainToInstance(EmploymentDecisionCommitDto, {
        ...commitDto(),
        complaint_category: 'gross_misconduct',
        decision_kind: undefined,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(withCategory.map((e) => e.property).sort()).toEqual([
      'complaint_category',
      'decision_kind',
    ]);

    const blocked: Array<[World, Record<string, unknown>, string]> = [
      [
        { roles: [{ role: 'admin', organization_id: 'other-school' }] },
        {},
        'decider_authority_current',
      ],
      [{ response: null }, {}, 'employee_response_or_waiver'],
      [{}, { reviews: [] }, 'required_reviews_resolved'],
      [{ policy: null }, {}, 'decision_policy_published'],
    ];
    for (const [world, over, gate] of blocked) {
      const { service, tx } = build(world);
      expect(
        await missingGatesOf(
          service.commit(SUBJECT, TENANT, SCOPE, commitDto(over), DECIDER),
        ),
      ).toEqual([gate]);
      expect(tx.employment_decisions.create).not.toHaveBeenCalled();
      expect(tx.employment_complaint_events.create).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    }

    // Every gate met: the decision records the human's kind and its gates, and
    // ends no employment.
    const { service, tx } = build();
    const result = await service.commit(
      SUBJECT,
      TENANT,
      SCOPE,
      commitDto(),
      DECIDER,
    );
    expect(result.effect).toEqual(EMPLOYMENT_DECISION_EFFECT);
    expect(EMPLOYMENT_DECISION_EFFECT.employmentEnded).toBe(false);
    expect(tx.employment_decisions.create.mock.calls[0][0].data).toMatchObject({
      decision_kind: 'sanction',
      decided_by: DECIDER,
      policy_version_id: POLICY,
      response_id: 'response-1',
    });
  });

  it('feature 16 BP-EMPLOYMENT-DISMISS-001 FR-007 NOT_PROVEN (a dismissal decision is gated on a finding, a response or waiver and reasons, and a category cannot authorize it, but no process ever makes a dismissal effective and the decision has no appeal gate: dismissal is not an exit transition type and EMPLOYMENT_DECISION_EFFECT.employmentEnded is false)', async () => {
    const { service } = build({ response: null });
    expect(
      await missingGatesOf(
        service.commit(
          SUBJECT,
          TENANT,
          SCOPE,
          commitDto({ decision_kind: 'dismissal' }),
          DECIDER,
        ),
      ),
    ).toEqual(['employee_response_or_waiver']);
    expect(EMPLOYMENT_TRANSITION_TYPES as readonly string[]).not.toContain(
      'dismissal',
    );
  });
});
