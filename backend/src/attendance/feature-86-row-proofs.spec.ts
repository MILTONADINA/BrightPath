/**
 * Feature 86 row proofs. Every case drives the real feature-86 service or
 * helper; only the Prisma boundary (and the provider adapters, which are IO)
 * is faked. Titles carry the requirement id and the spec row id.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { TertiaryEligibilityService } from './tertiary-eligibility.service';
import { TertiaryExamEligibilityService } from './tertiary-exam-eligibility.service';
import { TertiaryNoticesService } from './tertiary-notices.service';
import { TertiaryNoticeDispatchService } from './tertiary-notice-dispatch.service';
import { TertiaryExcusesService } from './tertiary-excuses.service';
import { TertiaryLatePolicyService } from './tertiary-late-policy.service';
import { TertiaryEngagementService } from './tertiary-engagement.service';
import { TertiaryExceptionsService } from './tertiary-exceptions.service';
import { TertiaryFeaturePhoneService } from './tertiary-feature-phone.service';
import type { FeaturePhoneProviderVerdict } from './tertiary-feature-phone.adapter';
import { TertiaryActivationEvidenceService } from './tertiary-activation-evidence.service';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import {
  CAPTURE_METHOD_EVIDENCE_KINDS,
  TERTIARY_BOUNDARY_CASES,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  actor,
  approvedRule,
  asPrisma,
  COHORT,
  EXAM,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const now = new Date('2026-11-10T12:00:00Z');
const later = new Date('2027-11-10T12:00:00Z');
const REQUESTER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const APPROVER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const POLICY = '99999999-9999-4999-8999-999999999999';
const SESSION = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const ELIGIBILITY_RULE = {
  ELIGIBILITY: { requires_attendance: true, attended_statuses: ['PRESENT'] },
};
const NOTICE_RULE = {
  audiences: ['LEARNER', 'GUARDIAN'],
  channels: ['IN_APP', 'SMS'],
  authenticated_channels: ['IN_APP'],
  wording_keys: ['attendance.advisory'],
  locales: ['en'],
};

/** A low-attendance projection: 1 present of 10, no open session (complete). */
function lowAttendance(prisma: PrismaMock): void {
  prisma.$queryRaw.mockResolvedValue([
    {
      status: 'PRESENT',
      n: 1,
      commits: 1,
      last_commit: new Date('2026-11-01T00:00:00Z'),
      corrections: 0,
      last_correction: null,
    },
    {
      status: 'ABSENT',
      n: 9,
      commits: 9,
      last_commit: new Date('2026-11-09T00:00:00Z'),
      corrections: 0,
      last_correction: null,
    },
  ]);
}

const decisionDto = (pv: string, over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  learner_id: LEARNER,
  cohort_id: COHORT,
  exam_ref: EXAM,
  exam_version: 2,
  rule_id: RULE,
  projection_version: pv,
  base_version: 0,
  state: 'INELIGIBLE' as const,
  kind: 'DECISION' as const,
  reason: 'reviewed attendance with the learner',
  ...over,
});

const echoCreate =
  (id: string) =>
  ({ data }: { data: Record<string, unknown> }) =>
    Promise.resolve({
      ...data,
      id,
      created_at: now,
      appeal_window_ends: null,
      override_expires: null,
    });

const noticeDto = (pv: string, over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  learner_id: LEARNER,
  cohort_id: COHORT,
  projection_version: pv,
  policy_rule_id: RULE,
  wording_key: 'attendance.advisory',
  locale: 'en',
  audiences: ['GUARDIAN' as const, 'LEARNER' as const],
  channels: ['IN_APP' as const, 'SMS' as const],
  carries_sensitive_percentage: true,
  ...over,
});

type DeliveryRow = {
  audience: string;
  channel: string;
  state: string;
  denial_code: string | null;
};

async function issueNotice(
  prisma: PrismaMock,
  over: Record<string, unknown> = {},
) {
  grant(prisma, 'tertiary.attendance.notice.issue');
  approvedRule(prisma, { NOTICE: NOTICE_RULE });
  const pv = (
    await computeTertiaryProjection(asPrisma(prisma), actor(), LEARNER, COHORT)
  ).projectionVersion;
  prisma.attendance_notices.create.mockResolvedValue({ id: 'notice-2' });
  prisma.attendance_notices.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValue({
      id: 'notice-2',
      learner_id: LEARNER,
      wording_key: 'attendance.advisory',
      locale: 'en',
      state: 'ISSUED',
      corrects_id: null,
    });
  const view = await new TertiaryNoticesService(asPrisma(prisma)).issue(
    actor(),
    noticeDto(pv, over),
  );
  return {
    view,
    rows: (prisma.attendance_notice_deliveries.createMany.mock.calls[0]?.[0]
      .data ?? []) as DeliveryRow[],
  };
}

describe('feature 86 proofs: eligibility decisions (FR-001 / US-86.1)', () => {
  let prisma: PrismaMock;
  let service: TertiaryEligibilityService;
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryEligibilityService(asPrisma(prisma));
    learnerExists(prisma);
    lowAttendance(prisma);
  });

  it('BP-BLUEPRINT-0530-001 FR-001 an override is a linked new version; stale evidence or authority denies and the prior decision is untouched', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    approvedRule(prisma, ELIGIBILITY_RULE);
    const pv = (
      await computeTertiaryProjection(
        asPrisma(prisma),
        actor(),
        LEARNER,
        COHORT,
      )
    ).projectionVersion;
    const override = decisionDto(pv, {
      kind: 'OVERRIDE',
      state: 'OVERRIDDEN',
      base_version: 1,
      supersedes_id: 'decision-1',
      override_expires: '2099-01-01T00:00:00Z',
      reason: 'documented hardship',
    });
    prisma.attendance_eligibility_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'decision-1', version_no: 1 });
    prisma.attendance_eligibility_decisions.create.mockImplementation(
      echoCreate('decision-2'),
    );
    const view = await service.record(actor(), override, now);
    expect(view).toMatchObject({
      state: 'OVERRIDDEN',
      kind: 'OVERRIDE',
      version_no: 2,
      supersedes_id: 'decision-1',
      decided_by: actor().userId,
    });
    expect(
      prisma.attendance_eligibility_decisions.updateMany,
    ).not.toHaveBeenCalled();

    // Stale evidence: the projection moved on since the reviewer read it.
    prisma.attendance_eligibility_decisions.create.mockClear();
    await expect(
      service.record(
        actor(),
        {
          ...override,
          intent_id: '88888888-8888-4888-8888-888888888888',
          projection_version: 'old',
        },
        now,
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
    // Stale authority: no decide capability.
    grant(prisma);
    await expect(service.record(actor(), override, now)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0530-001 US-86.1 a low percentage creates no decision or warning; an approved rule yields one reasoned decision, a correction links it', async () => {
    grant(
      prisma,
      'tertiary.attendance.projection.read',
      'tertiary.attendance.eligibility.decide',
    );
    const projection = await service.projection(actor(), {
      learner_id: LEARNER,
      cohort_id: COHORT,
    });
    expect(projection).toMatchObject({
      denominator: 10,
      signal: 'policy_missing',
    });
    expect(projection).not.toHaveProperty('percentage');
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
    expect(prisma.attendance_notices.create).not.toHaveBeenCalled();
    // No decision contract: the reviewer cannot bar the learner either.
    await expect(
      service.record(actor(), decisionDto(projection.projection_version), now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.POLICY.MISSING' });
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();

    approvedRule(prisma, ELIGIBILITY_RULE);
    prisma.attendance_eligibility_decisions.create.mockImplementation(
      echoCreate('decision-1'),
    );
    const first = await service.record(
      actor(),
      decisionDto(projection.projection_version),
      now,
    );
    expect(first).toMatchObject({
      version_no: 1,
      state: 'INELIGIBLE',
      supersedes_id: null,
      numerator: 1,
      denominator: 10,
    });
    expect(
      prisma.attendance_eligibility_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      reason: 'reviewed attendance with the learner',
    });
    expect(prisma.attendance_notices.create).not.toHaveBeenCalled();

    prisma.attendance_eligibility_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'decision-1', version_no: 1 });
    prisma.attendance_eligibility_decisions.create.mockImplementation(
      echoCreate('decision-2'),
    );
    const corrected = await service.record(
      actor(),
      decisionDto(projection.projection_version, {
        intent_id: '88888888-8888-4888-8888-888888888888',
        kind: 'CORRECTION',
        state: 'ELIGIBLE',
        base_version: 1,
        supersedes_id: 'decision-1',
      }),
      now,
    );
    expect(corrected).toMatchObject({
      version_no: 2,
      supersedes_id: 'decision-1',
      state: 'ELIGIBLE',
    });
  });
});

describe('feature 86 proofs: advisory notices (FR-002 / FR-003 / US-86.2)', () => {
  let prisma: PrismaMock;
  beforeEach(() => {
    prisma = prismaMock();
    learnerExists(prisma);
    lowAttendance(prisma);
  });

  it('BP-BLUEPRINT-0531-001 FR-002 no policy issues nothing; a sensitive percentage never rides an unauthenticated channel; enrolment implies no guardian; an undelivered notice is no academic decision', async () => {
    grant(prisma, 'tertiary.attendance.notice.issue');
    await expect(
      new TertiaryNoticesService(asPrisma(prisma)).issue(
        actor(),
        noticeDto('pv'),
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.POLICY.MISSING' });
    expect(prisma.attendance_notices.create).not.toHaveBeenCalled();

    const { view, rows } = await issueNotice(prisma);
    const byPair = Object.fromEntries(
      rows.map((r) => [`${r.audience}/${r.channel}`, r.denial_code]),
    );
    expect(byPair['GUARDIAN/IN_APP']).toBe('guardian_relationship_absent');
    expect(byPair['GUARDIAN/SMS']).toBe('guardian_relationship_absent');
    expect(byPair['LEARNER/SMS']).toBe('preference_withdrawn');
    expect(rows.every((r) => r.state === 'DENIED')).toBe(true);
    expect(view.is_academic_decision).toBe(false);
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0531-001 FR-002 wording or locale outside the approved policy denies the delivery', async () => {
    const { rows: wording } = await issueNotice(prisma, {
      wording_key: 'attendance.threat',
      carries_sensitive_percentage: false,
    });
    expect(wording.map((r) => r.denial_code)).toEqual(
      Array(4).fill('wording_not_in_policy'),
    );
    prisma.attendance_notice_deliveries.createMany.mockClear();
    const { rows: locale } = await issueNotice(prisma, {
      locale: 'fr',
      carries_sensitive_percentage: false,
    });
    expect(locale.map((r) => r.denial_code)).toEqual(
      Array(4).fill('locale_not_in_policy'),
    );
  });

  describe('dispatch', () => {
    const adapter = {
      channel: 'IN_APP',
      send: jest.fn().mockResolvedValue({ accepted: true }),
    };
    beforeEach(() => adapter.send.mockClear());

    function queue(over: { state?: string } = {}) {
      prisma.attendance_notice_deliveries.findMany.mockImplementation(
        (args: { select: Record<string, boolean> }) =>
          Promise.resolve(
            args.select.notice_id
              ? [{ id: 'delivery-1', notice_id: 'notice-1' }]
              : [
                  {
                    id: 'delivery-1',
                    audience: 'GUARDIAN',
                    channel: 'IN_APP',
                    recipient_ref: 'ref',
                  },
                ],
          ),
      );
      prisma.attendance_notices.findMany.mockResolvedValue([
        {
          id: 'notice-1',
          state: over.state ?? 'ISSUED',
          policy_rule_id: RULE,
          wording_key: 'attendance.advisory',
          locale: 'en',
          carries_sensitive_percentage: false,
        },
      ]);
    }
    const dispatch = () =>
      new TertiaryNoticeDispatchService(asPrisma(prisma), [
        adapter as never,
      ]).dispatchScope({ tenantId: TENANT, organizationId: SCHOOL }, now);

    it('BP-BLUEPRINT-0531-001 FR-003 a revoked guardian relationship denies a queued delivery before any provider is called', async () => {
      queue();
      approvedRule(prisma, {
        NOTICE: {
          ...NOTICE_RULE,
          audiences: ['GUARDIAN'],
          channels: ['IN_APP'],
        },
      });
      await expect(dispatch()).resolves.toMatchObject({
        claimed: 1,
        delivered: 0,
        denied: 1,
      });
      expect(adapter.send).not.toHaveBeenCalled();
      expect(
        prisma.attendance_notice_deliveries.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'delivery-1',
            tenant_id: TENANT,
            organization_id: SCHOOL,
            state: 'PENDING',
          }),
          data: expect.objectContaining({
            state: 'DENIED',
            denial_code: 'guardian_relationship_absent',
          }),
        }),
      );
      expect(
        prisma.attendance_eligibility_decisions.create,
      ).not.toHaveBeenCalled();
    });

    it('BP-BLUEPRINT-0531-001 FR-003 missing policy authority or a withdrawn notice denies dispatch', async () => {
      queue();
      await expect(dispatch()).resolves.toMatchObject({
        delivered: 0,
        denied: 1,
      });
      expect(
        prisma.attendance_notice_deliveries.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ denial_code: 'policy_missing' }),
        }),
      );
      prisma.attendance_notice_deliveries.updateMany.mockClear();
      queue({ state: 'WITHDRAWN' });
      const result = await dispatch();
      expect(result.denials).toEqual({ notice_withdrawn: 1 });
      expect(adapter.send).not.toHaveBeenCalled();
    });

    it('BP-BLUEPRINT-0531-001 FR-003 corrected attendance corrects the notice and withdraws pending deliveries without another academic decision', async () => {
      grant(prisma, 'tertiary.attendance.notice.issue');
      approvedRule(prisma, { NOTICE: NOTICE_RULE });
      const pv = (
        await computeTertiaryProjection(
          asPrisma(prisma),
          actor(),
          LEARNER,
          COHORT,
        )
      ).projectionVersion;
      prisma.attendance_notices.updateMany.mockResolvedValue({ count: 1 });
      prisma.attendance_notices.create.mockResolvedValue({ id: 'notice-2' });
      prisma.attendance_notices.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValue({
          id: 'notice-2',
          learner_id: LEARNER,
          wording_key: 'attendance.advisory',
          locale: 'en',
          state: 'ISSUED',
          corrects_id: 'notice-1',
        });
      const view = await new TertiaryNoticesService(asPrisma(prisma)).issue(
        actor(),
        noticeDto(pv, { corrects_id: 'notice-1' }),
      );
      expect(prisma.attendance_notices.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'notice-1',
            learner_id: LEARNER,
            state: 'ISSUED',
            tenant_id: TENANT,
          }),
          data: { state: 'CORRECTED' },
        }),
      );
      expect(
        prisma.attendance_notice_deliveries.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            notice_id: 'notice-1',
            state: 'PENDING',
          }),
          data: { state: 'WITHDRAWN' },
        }),
      );
      expect(view).toMatchObject({
        corrects_id: 'notice-1',
        is_academic_decision: false,
      });
      expect(
        prisma.attendance_eligibility_decisions.create,
      ).not.toHaveBeenCalled();
    });
  });

  it('BP-BLUEPRINT-0531-001 US-86.2 the queued-then-revoked scenario sends nothing, a sensitive SMS is denied and no guardian is inferred', async () => {
    const send = jest.fn().mockResolvedValue({ accepted: true });
    const { rows } = await issueNotice(prisma, {
      audiences: ['GUARDIAN'],
      channels: ['SMS'],
    });
    expect(rows).toEqual([
      expect.objectContaining({
        audience: 'GUARDIAN',
        channel: 'SMS',
        state: 'DENIED',
        denial_code: 'guardian_relationship_absent',
      }),
    ]);
    prisma.attendance_notice_deliveries.findMany.mockImplementation(
      (args: { select: Record<string, boolean> }) =>
        Promise.resolve(
          args.select.notice_id
            ? [{ id: 'd-1', notice_id: 'n-1' }]
            : [
                {
                  id: 'd-1',
                  audience: 'GUARDIAN',
                  channel: 'IN_APP',
                  recipient_ref: 'ref',
                },
              ],
        ),
    );
    prisma.attendance_notices.findMany.mockResolvedValue([
      {
        id: 'n-1',
        state: 'ISSUED',
        policy_rule_id: RULE,
        wording_key: 'attendance.advisory',
        locale: 'en',
        carries_sensitive_percentage: true,
      },
    ]);
    const dispatched = await new TertiaryNoticeDispatchService(
      asPrisma(prisma),
      [{ channel: 'IN_APP', send } as never],
    ).dispatchScope({ tenantId: TENANT, organizationId: SCHOOL }, now);
    expect(dispatched).toMatchObject({ delivered: 0, denied: 1 });
    expect(send).not.toHaveBeenCalled();
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
  });
});

describe('feature 86 proofs: absence excuses (FR-004 / US-86.3)', () => {
  let prisma: PrismaMock;
  let service: TertiaryExcusesService;
  const EXCUSE_RULE = {
    reason_categories: ['MEDICAL'],
    denominator_effects: ['EXCLUDED'],
    minimum_evidence_required: true,
  };
  const decide = (over: Record<string, unknown>) => ({
    intent_id: INTENT,
    outcome: 'APPROVED' as const,
    denominator_effect: 'EXCLUDED',
    base_version: 0,
    reason: 'clinic visit',
    ...over,
  });
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExcusesService(asPrisma(prisma));
    learnerExists(prisma);
  });

  it('BP-BLUEPRINT-0532-001 FR-004 a lecturer sees only the outcome; evidence needs the reviewer capability; a quarantined upload grants no authority', async () => {
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      session_id: SESSION,
      learner_id: LEARNER,
      outcome: 'REQUESTED',
      denominator_effect: null,
    });
    grant(
      prisma,
      'tertiary.attendance.projection.read',
      'tertiary.attendance.excuse.decide',
    );
    const lecturerView = await service.outcome(actor(), 'excuse-1');
    expect(lecturerView).toMatchObject({
      outcome: 'REQUESTED',
      denominator_effect: null,
    });
    expect(JSON.stringify(lecturerView)).not.toMatch(/evidence|clinic|upload/i);
    // Wrong purpose: holding decide authority does not open health evidence.
    await expect(service.evidence(actor(), 'excuse-1')).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    expect(prisma.attendance_excuse_evidence.findMany).not.toHaveBeenCalled();
    // Reviewer view: the quarantined reference stays hidden and the read is audited.
    grant(prisma, 'tertiary.attendance.excuse.evidence.review');
    prisma.attendance_excuse_evidence.findMany.mockResolvedValue([
      { evidence_ref: 'scan-pending', scan_state: 'QUARANTINED' },
    ]);
    const reviewer = await service.evidence(actor(), 'excuse-1');
    expect(reviewer.evidence).toEqual([
      { scan_state: 'QUARANTINED', reference: null },
    ]);
    expect(reviewer.outcome).toBe('REQUESTED');
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0532-001 FR-004 approval needs the policy minimum evidence and a policy denominator effect', async () => {
    grant(prisma, 'tertiary.attendance.excuse.decide');
    approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      policy_rule_id: RULE,
      minimum_evidence: null,
    });
    await expect(
      service.decide(actor(), 'excuse-1', decide({}), now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.EVIDENCE.PENDING' });
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      policy_rule_id: RULE,
      minimum_evidence: 'note',
    });
    await expect(
      service.decide(
        actor(),
        'excuse-1',
        decide({ denominator_effect: 'ANYTHING' }),
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    expect(prisma.attendance_excuse_decisions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0532-001 US-86.3 request keeps health evidence quarantined; appeal-driven correction appends a version and rewrites neither the first decision nor the session', async () => {
    grant(
      prisma,
      'tertiary.attendance.excuse.request',
      'tertiary.attendance.excuse.decide',
    );
    approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
    prisma.attendance_sessions.findFirst.mockResolvedValue({ id: SESSION });
    prisma.attendance_excuses.create.mockResolvedValue({ id: 'excuse-1' });
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      session_id: SESSION,
      learner_id: LEARNER,
      outcome: 'REQUESTED',
      denominator_effect: null,
    });
    prisma.attendance_excuses.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.request(
        actor(),
        {
          intent_id: INTENT,
          session_id: SESSION,
          learner_id: LEARNER,
          policy_rule_id: RULE,
          reason_category: 'GOSSIP',
        },
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    prisma.attendance_excuses.findFirst.mockResolvedValueOnce(null);
    await service.request(
      actor(),
      {
        intent_id: INTENT,
        session_id: SESSION,
        learner_id: LEARNER,
        policy_rule_id: RULE,
        reason_category: 'MEDICAL',
        minimum_evidence: 'self-declaration',
        health_evidence_refs: ['up-1'],
      },
      now,
    );
    expect(
      prisma.attendance_excuses.create.mock.calls[0][0].data,
    ).not.toHaveProperty('health_evidence_refs');
    expect(prisma.attendance_excuse_evidence.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          evidence_ref: 'up-1',
          scan_state: 'QUARANTINED',
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      ],
    });

    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      policy_rule_id: RULE,
      minimum_evidence: 'self-declaration',
    });
    prisma.attendance_excuse_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await service.decide(actor(), 'excuse-1', decide({}), now);
    prisma.attendance_excuse_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 1 });
    await service.decide(
      actor(),
      'excuse-1',
      decide({
        intent_id: '88888888-8888-4888-8888-888888888888',
        outcome: 'REJECTED',
        base_version: 1,
        reason: 'correction after appeal',
      }),
      now,
    );
    const versions = prisma.attendance_excuse_decisions.create.mock.calls.map(
      (c) => c[0].data.version_no,
    );
    expect(versions).toEqual([1, 2]);
    expect(
      prisma.attendance_excuse_decisions.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.attendance_excuses.updateMany.mock.calls[1][0].data).toEqual({
      outcome: 'REJECTED',
      denominator_effect: null,
    });
  });
});

describe('feature 86 proofs: late-arrival semantics (FR-005 / US-86.4)', () => {
  let prisma: PrismaMock;
  let service: TertiaryLatePolicyService;
  const row = (over: Record<string, unknown>) => ({
    id: 'late-1',
    policy_version_id: POLICY,
    version_no: 1,
    status: 'ACTIVE',
    grace_interval_minutes: 7,
    late_state_meaning: 'LATE_ARRIVAL',
    aggregate_consequence: null,
    supersedes_id: null,
    ...over,
  });
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryLatePolicyService(asPrisma(prisma));
  });

  it('BP-BLUEPRINT-0533-001 FR-005 grace and late come only from the approved version; none, or a removed one, yields raw minutes at every duration', async () => {
    for (const head of [
      null,
      row({
        status: 'REMOVED',
        grace_interval_minutes: null,
        late_state_meaning: null,
        version_no: 2,
      }),
    ]) {
      prisma.attendance_late_policies.findFirst.mockResolvedValue(head);
      for (const minutes of [0, 7, 15, 16, 45, 180]) {
        await expect(
          service.lateStateOf(actor(), POLICY, minutes),
        ).resolves.toEqual({ state: 'NO_LATE_SEMANTICS', minutes });
      }
    }
    prisma.attendance_late_policies.findFirst.mockResolvedValue(row({}));
    await expect(
      service.lateStateOf(actor(), POLICY, 7),
    ).resolves.toMatchObject({ state: 'ON_TIME', meaning: 'LATE_ARRIVAL' });
    await expect(
      service.lateStateOf(actor(), POLICY, 8),
    ).resolves.toMatchObject({ state: 'LATE' });
    expect(prisma.attendance_late_policies.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          policy_version_id: POLICY,
        },
      }),
    );
  });

  it('BP-BLUEPRINT-0533-001 FR-005 removing the policy is a new REMOVED version that clears grace, meaning and any aggregate consequence', async () => {
    grant(prisma, 'tertiary.attendance.late_policy.configure');
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
    });
    prisma.attendance_late_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'late-1', version_no: 1 });
    prisma.attendance_late_policies.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'late-2', ...data }),
    );
    const view = await service.configure(
      actor(),
      POLICY,
      { intent_id: INTENT, base_version: 1, remove: true } as never,
      now,
    );
    expect(
      prisma.attendance_late_policies.create.mock.calls[0][0].data,
    ).toMatchObject({
      status: 'REMOVED',
      grace_interval_minutes: null,
      late_state_meaning: null,
      aggregate_consequence: null,
      supersedes_id: 'late-1',
      version_no: 2,
    });
    expect(view).toMatchObject({
      late_semantics_active: false,
      grace_interval_minutes: null,
      aggregate_consequence: null,
    });
  });

  it('BP-BLUEPRINT-0533-001 US-86.4 the late-policy code and configuration carry no fifteen-minute default and no lates-to-absence rule', async () => {
    const dir = __dirname;
    const files = [
      'tertiary-late-policy.service.ts',
      'tertiary-late-policy.helper.ts',
      'dto/tertiary-late-policy.dto.ts',
      '../common/graph-tertiary-attendance-decisions-policy-helper.ts',
      'tertiary-attendance-decisions.helper.ts',
    ].map((f) => readFileSync(join(dir, f), 'utf8'));
    const defaults =
      /(grace\w*\s*(?:[:=]|\?\?|\|\|)\s*15\b|\bfifteen\b|\b15\s*min|three\s+lates?|lates?\s*(?:to|=|equals?)\s*(?:an?\s+)?absen|\blate_count\b)/i;
    for (const source of files) expect(source).not.toMatch(defaults);
    // Behavioural twin: a removed profile converts no arrival, however late or often.
    prisma.attendance_late_policies.findFirst.mockResolvedValue(
      row({
        status: 'REMOVED',
        grace_interval_minutes: null,
        late_state_meaning: null,
      }),
    );
    const arrivals = await Promise.all(
      [14, 15, 16, 16, 16].map((m) => service.lateStateOf(actor(), POLICY, m)),
    );
    expect(arrivals.map((a) => a.state)).toEqual(
      Array(5).fill('NO_LATE_SEMANTICS'),
    );
  });
});

describe('feature 86 proofs: engagement inference (FR-006)', () => {
  const MODEL = {
    purpose: 'learner-support',
    minimum_cohort: 10,
    purpose_withdrawn: false,
    bias_evidence_valid: true,
  };
  const ind = (id: string, size: number, complete = true) => ({
    id,
    cohort_key: `k-${id}`,
    cohort_size: size,
    source_complete: complete,
    indicator: { band: 'review' },
    interpretation: 'prompt a conversation',
    contestation_state: 'NONE',
  });
  let prisma: PrismaMock;
  let service: TertiaryEngagementService;
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryEngagementService(asPrisma(prisma));
    grant(prisma, 'tertiary.analytics.engagement.read');
  });

  it('BP-BLUEPRINT-0538-001 FR-006 no approved model publishes and reads nothing; invalid bias, withdrawn purpose, incomplete source or small cohort suppress and route review; none decides a consequence', async () => {
    const none = await service.list(actor(), { model_rule_id: RULE });
    expect(none).toMatchObject({
      model: null,
      data: [],
      decides_academic_consequence: false,
    });
    expect(prisma.engagement_indicators.findMany).not.toHaveBeenCalled();

    prisma.engagement_indicators.findMany.mockResolvedValue([
      ind('a', 50),
      ind('b', 9),
      ind('c', 50, false),
    ]);
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
    const ok = await service.list(actor(), { model_rule_id: RULE });
    expect(
      ok.data.map((d) => [d.published, d.suppression, d.human_review]),
    ).toEqual([
      [true, null, false],
      [false, 'below_minimum_cohort', true],
      [false, 'source_incomplete', true],
    ]);
    expect(ok.data[0]).toMatchObject({
      indicator: { band: 'review' },
      contestation_state: 'NONE',
      interpretation: 'prompt a conversation',
    });
    expect(ok.data[1].indicator).toBeNull();
    expect(ok.decides_academic_consequence).toBe(false);
    expect(prisma.engagement_indicators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          model_rule_id: RULE,
        }),
      }),
    );

    approvedRule(prisma, {
      ENGAGEMENT_MODEL: { ...MODEL, bias_evidence_valid: false },
    });
    expect(
      (await service.list(actor(), { model_rule_id: RULE })).data[0],
    ).toMatchObject({
      published: false,
      suppression: 'bias_evidence_invalid',
      human_review: true,
    });
    approvedRule(prisma, {
      ENGAGEMENT_MODEL: { ...MODEL, purpose_withdrawn: true },
    });
    expect(
      (await service.list(actor(), { model_rule_id: RULE })).data[0],
    ).toMatchObject({ published: false, suppression: 'purpose_withdrawn' });
  });
});

describe('feature 86 proofs: exam registration eligibility (FR-007)', () => {
  let prisma: PrismaMock;
  let service: TertiaryExamEligibilityService;
  const check = (version = 2) =>
    service.check(
      actor(),
      EXAM,
      { learner_id: LEARNER, exam_version: version, rule_id: RULE },
      now,
    );
  const decision = (over: Record<string, unknown> = {}) => ({
    id: 'd-1',
    state: 'ELIGIBLE',
    exam_ref: EXAM,
    exam_version: 2,
    rule_id: RULE,
    ...over,
  });
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExamEligibilityService(asPrisma(prisma));
    learnerExists(prisma);
    grant(prisma, 'tertiary.attendance.eligibility.read');
  });

  it('BP-BLUEPRINT-0539-001 FR-007 missing rule or decision is PENDING, an open appeal is APPEALED, a non-attendance programme is ELIGIBLE, another exam version is 409', async () => {
    await expect(check()).resolves.toMatchObject({
      state: 'PENDING',
      source: 'policy_missing',
    });
    approvedRule(prisma, {
      ELIGIBILITY: {
        requires_attendance: false,
        attended_statuses: ['PRESENT'],
      },
    });
    await expect(check()).resolves.toMatchObject({
      state: 'ELIGIBLE',
      source: 'not_required',
    });
    approvedRule(prisma, ELIGIBILITY_RULE);
    await expect(check()).resolves.toMatchObject({
      state: 'PENDING',
      source: 'no_decision',
      decision_id: null,
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      decision({ state: 'INELIGIBLE' }),
    );
    await expect(check()).resolves.toMatchObject({
      state: 'INELIGIBLE',
      decision_id: 'd-1',
    });
    prisma.attendance_decision_appeals.findFirst.mockResolvedValue({
      id: 'appeal-1',
    });
    await expect(check()).resolves.toMatchObject({ state: 'APPEALED' });
    expect(prisma.attendance_decision_appeals.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          target_id: 'd-1',
          status: 'OPEN',
        }),
      }),
    );
    await expect(check(3)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.BASE.STALE',
    });
    expect(prisma.attendance_sessions.count).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('feature 86 proofs: academic exceptions (FR-008)', () => {
  let prisma: PrismaMock;
  let service: TertiaryExceptionsService;
  const stored = (over: Record<string, unknown> = {}) => ({
    id: 'exception-1',
    learner_id: LEARNER,
    exam_ref: EXAM,
    exam_version: 2,
    rule_id: RULE,
    exception_policy_id: POLICY,
    reason: 'documented hardship',
    evidence_refs: ['ev-1'],
    state: 'REQUESTED',
    requested_by: REQUESTER,
    approved_by: null,
    expires_at: new Date('2026-12-01T00:00:00Z'),
    decided_at: null,
    supersedes_id: null,
    decision_intent_id: null,
    decision_digest: null,
    ...over,
  });
  const decide = (over: Record<string, unknown> = {}) => ({
    intent_id: INTENT,
    outcome: 'APPROVED' as const,
    reason: 'verified',
    ...over,
  });
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExceptionsService(asPrisma(prisma));
    learnerExists(prisma);
    approvedRule(prisma, {
      ...ELIGIBILITY_RULE,
      EXCEPTION: { minimum_evidence_items: 1, max_validity_days: 60 },
    });
  });

  it('BP-BLUEPRINT-0540-001 FR-008 a title grants nothing; requester, expired, evidence-less or stale-policy approvals deny; a valid approval binds exact scope', async () => {
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    grant(prisma);
    await expect(
      service.decide(actor('admin-title'), 'exception-1', decide(), now),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    grant(prisma, 'tertiary.attendance.exception.approve');
    await expect(
      service.decide(actor(REQUESTER), 'exception-1', decide(), now),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED',
    });
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({ expires_at: new Date('2026-11-01T00:00:00Z') }),
    );
    await expect(
      service.decide(actor(APPROVER), 'exception-1', decide(), now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED' });
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({ evidence_refs: [] }),
    );
    await expect(
      service.decide(actor(APPROVER), 'exception-1', decide(), now),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored());
    approvedRule(prisma, ELIGIBILITY_RULE); // exception policy no longer approved
    await expect(
      service.decide(actor(APPROVER), 'exception-1', decide(), now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
    expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();

    approvedRule(prisma, {
      ...ELIGIBILITY_RULE,
      EXCEPTION: { minimum_evidence_items: 1, max_validity_days: 60 },
    });
    prisma.academic_exceptions.findFirst.mockResolvedValue(
      stored({ supersedes_id: 'old-1' }),
    );
    prisma.academic_exceptions.findFirstOrThrow.mockResolvedValue(
      stored({
        state: 'APPROVED',
        approved_by: APPROVER,
        decided_at: now,
        supersedes_id: 'old-1',
      }),
    );
    const view = await service.decide(
      actor(APPROVER),
      'exception-1',
      decide(),
      now,
    );
    expect(view).toMatchObject({
      state: 'APPROVED',
      approved_by: APPROVER,
      learner_id: LEARNER,
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: RULE,
    });
    expect(prisma.academic_exceptions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'SUPERSEDED' } }),
    );
  });

  it('BP-BLUEPRINT-0540-001 FR-008 an approved exception overrides exactly its learner, exam version and rule, and only until it expires', async () => {
    const exams = new TertiaryExamEligibilityService(asPrisma(prisma));
    grant(prisma, 'tertiary.attendance.eligibility.read');
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue({
      id: 'd-1',
      state: 'INELIGIBLE',
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: RULE,
    });
    const expiry = new Date('2026-12-01T00:00:00Z');
    prisma.academic_exceptions.findFirst.mockImplementation(
      (args: {
        where: Record<string, unknown> & { expires_at: { gt: Date } };
      }) =>
        Promise.resolve(
          args.where.learner_id === LEARNER &&
            args.where.exam_version === 2 &&
            args.where.rule_id === RULE &&
            args.where.state === 'APPROVED' &&
            expiry > args.where.expires_at.gt
            ? { id: 'exception-1' }
            : null,
        ),
    );
    const q = { learner_id: LEARNER, exam_version: 2, rule_id: RULE };
    await expect(exams.check(actor(), EXAM, q, now)).resolves.toMatchObject({
      state: 'OVERRIDDEN',
      source: 'exception',
      exception_id: 'exception-1',
    });
    await expect(
      exams.check(actor(), EXAM, q, new Date('2026-12-02T00:00:00Z')),
    ).resolves.toMatchObject({ state: 'INELIGIBLE', exception_id: null });
  });
});

describe('feature 86 proofs: feature-phone check-in (FR-009)', () => {
  let prisma: PrismaMock;
  const verdict = (
    over: Partial<FeaturePhoneProviderVerdict> = {},
  ): FeaturePhoneProviderVerdict => ({
    authenticated: true,
    tenantId: TENANT,
    organizationId: SCHOOL,
    providerAccountRef: 'acct',
    accountBound: true,
    costAuthorityCurrent: true,
    identityBindingRef: 'binding',
    simSwapDetected: false,
    disclosureCurrent: true,
    ...over,
  });
  const make = (v: FeaturePhoneProviderVerdict) =>
    new TertiaryFeaturePhoneService(asPrisma(prisma), [
      {
        provider: 'sandbox',
        authenticate: () => Promise.resolve(true),
        verify: () => Promise.resolve(v),
      },
    ]);
  const message = {
    channel: 'SMS' as const,
    replay_key: 'm-1',
    msisdn_token: 't',
    code: 'OK1',
  };
  const msg = Buffer.from(JSON.stringify(message));
  beforeEach(() => {
    prisma = prismaMock();
    prisma.feature_phone_checkins.create.mockResolvedValue({ id: 'c-1' });
  });

  it('BP-BLUEPRINT-0541-001 FR-009 SMS and USSD record evidence only; a code or phone is not presence; each missing authority denies the effect', async () => {
    await expect(make(verdict()).receive('sandbox', {}, msg)).resolves.toEqual({
      admitted: true,
      creates_presence: false,
    });
    expect(
      prisma.feature_phone_checkins.create.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'EVIDENCE_ONLY',
      denial_code: null,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    const denials: Array<[Partial<FeaturePhoneProviderVerdict>, string]> = [
      [{ simSwapDetected: true }, 'sim_swap'],
      [{ disclosureCurrent: false }, 'disclosure_revoked'],
      [{ costAuthorityCurrent: false }, 'cost_authority_missing'],
      [{ accountBound: false }, 'provider_account_unbound'],
      [{ identityBindingRef: null }, 'identity_unbound'],
    ];
    for (const [over, code] of denials) {
      prisma.feature_phone_checkins.create.mockClear();
      await expect(
        make(verdict(over)).receive(
          'sandbox',
          {},
          Buffer.from(JSON.stringify({ ...message, channel: 'USSD' })),
        ),
      ).resolves.toEqual({ admitted: false, creates_presence: false });
      expect(
        prisma.feature_phone_checkins.create.mock.calls[0][0].data,
      ).toMatchObject({
        outcome: 'DENIED',
        denial_code: code,
        channel: 'USSD',
      });
    }
    // Replay: no second record. No adapter / unauthenticated: the disabled response.
    prisma.feature_phone_checkins.create.mockClear();
    prisma.feature_phone_checkins.findFirst.mockResolvedValue({ id: 'c-0' });
    await expect(make(verdict()).receive('sandbox', {}, msg)).resolves.toEqual({
      admitted: false,
      creates_presence: false,
    });
    expect(prisma.feature_phone_checkins.create).not.toHaveBeenCalled();
    await expect(
      make(verdict()).receive('unknown', {}, msg),
    ).rejects.toMatchObject({ response: { code: 'AUTH.MACHINE.REFUSED' } });
    await expect(
      make(verdict({ authenticated: false })).receive('sandbox', {}, msg),
    ).rejects.toMatchObject({ response: { code: 'AUTH.MACHINE.REFUSED' } });
    for (const model of ['attendance_sessions', 'students'] as const) {
      expect(prisma[model].create).not.toHaveBeenCalled();
    }
  });
});

describe('feature 86 proofs: capture-method activation and boundary evidence (FR-010 / FR-011)', () => {
  let prisma: PrismaMock;
  let service: TertiaryActivationEvidenceService;
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryActivationEvidenceService(asPrisma(prisma));
    grant(
      prisma,
      'tertiary.attendance.capture_method.evidence.record',
      'tertiary.attendance.boundary_case.record',
    );
  });

  it('BP-BLUEPRINT-0542-001 FR-010 an unmeasured claim and an expired study each block only that method with the exact kinds named, accessible path intact', async () => {
    prisma.capture_method_activation_evidence.findFirst.mockImplementation(
      (args: {
        where: { evidence_kind: string; measured: boolean; method: string };
      }) => {
        const kind = args.where.evidence_kind;
        if (args.where.method !== 'biometric.face')
          return Promise.resolve(null);
        if (kind === 'false_accept_rate' && args.where.measured)
          return Promise.resolve(null); // marketing claim only
        return Promise.resolve({
          evidence_kind: kind,
          measured: true,
          expires_at: kind === 'coercion' ? now : later,
        });
      },
    );
    await expect(
      service.methodActivation(actor(), 'biometric.face', now),
    ).resolves.toEqual({
      method: 'biometric.face',
      activatable: false,
      missing: ['false_accept_rate'],
      stale: ['coercion'],
      accessible_path_preserved: true,
    });
    const other = await service.methodActivation(
      actor(),
      'biometric.fingerprint',
      now,
    );
    expect(other.missing).toEqual([...CAPTURE_METHOD_EVIDENCE_KINDS]);
    expect(other.accessible_path_preserved).toBe(true);
    prisma.capture_method_activation_evidence.findFirst.mockImplementation(
      (args: { where: { evidence_kind: string } }) =>
        Promise.resolve({
          evidence_kind: args.where.evidence_kind,
          measured: true,
          expires_at: later,
        }),
    );
    await expect(
      service.methodActivation(actor(), 'biometric.face', now),
    ).resolves.toMatchObject({ activatable: true, missing: [], stale: [] });
  });

  it('BP-BLUEPRINT-0543-001 FR-011 an operation is complete only when every named case passed with all five fields; any gap names the exact case', async () => {
    const complete = (
      caseName: string,
      over: Record<string, unknown> = {},
    ) => ({
      case_name: caseName,
      passed: true,
      expected_result: 'denied',
      safe_signal: 'counter',
      containment: 'disable',
      recovery: 'replay',
      evidence_ref: 'run-1',
      ...over,
    });
    expect(TERTIARY_BOUNDARY_CASES).toHaveLength(17);
    prisma.boundary_case_records.findFirst.mockImplementation(
      (args: { where: { case_name: string; operation: string } }) =>
        Promise.resolve(
          args.where.operation === 'exam.registration'
            ? complete(args.where.case_name)
            : null,
        ),
    );
    await expect(
      service.boundaryCompleteness(actor(), 'exam.registration', now),
    ).resolves.toEqual({
      operation: 'exam.registration',
      complete: true,
      missing: [],
    });
    await expect(
      service.boundaryCompleteness(actor(), 'timetable.publish', now),
    ).resolves.toMatchObject({
      complete: false,
      missing: [...TERTIARY_BOUNDARY_CASES],
    });
    prisma.boundary_case_records.findFirst.mockImplementation(
      (args: { where: { case_name: string } }) =>
        Promise.resolve(
          complete(
            args.where.case_name,
            args.where.case_name === 'device_loss'
              ? { recovery: '  ' }
              : args.where.case_name === 'wrong_tenant'
                ? { passed: false }
                : {},
          ),
        ),
    );
    await expect(
      service.boundaryCompleteness(actor(), 'exam.registration', now),
    ).resolves.toMatchObject({
      complete: false,
      missing: ['wrong_tenant', 'device_loss'],
    });
    expect(prisma.boundary_case_records.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
  });
});
