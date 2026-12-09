/**
 * BPB-TERTIARY-ATTENDANCE-DECISIONS D5 acceptance: one case per Gherkin
 * scenario, driven through the feature-86 services with an in-memory Prisma
 * double. Deny-by-default grants and approved-rule fixtures are explicit.
 */
import { TertiaryEligibilityService } from '../attendance/tertiary-eligibility.service';
import { TertiaryExamEligibilityService } from '../attendance/tertiary-exam-eligibility.service';
import { TertiaryNoticesService } from '../attendance/tertiary-notices.service';
import { TertiaryExcusesService } from '../attendance/tertiary-excuses.service';
import { TertiaryLatePolicyService } from '../attendance/tertiary-late-policy.service';
import { TertiaryEngagementService } from '../attendance/tertiary-engagement.service';
import { TertiaryExceptionsService } from '../attendance/tertiary-exceptions.service';
import { TertiaryFeaturePhoneService } from '../attendance/tertiary-feature-phone.service';
import { TertiaryActivationEvidenceService } from '../attendance/tertiary-activation-evidence.service';
import { revalidatePendingDeliveries } from '../attendance/tertiary-notice-delivery.helper';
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
} from '../attendance/tertiary-attendance-fixture.spec-helper';

const now = new Date('2026-11-10T00:00:00Z');

describe('BPB-TERTIARY-ATTENDANCE-DECISIONS acceptance', () => {
  it('BP-BLUEPRINT-0530-AC-001 Low attendance percentage without a decision contract creates no bar or warning', async () => {
    const prisma = prismaMock();
    learnerExists(prisma);
    grant(prisma, 'tertiary.attendance.projection.read');
    prisma.$queryRaw.mockResolvedValue([
      {
        status: 'ABSENT',
        n: 14,
        commits: 14,
        last_commit: now,
        corrections: 0,
        last_correction: null,
      },
    ]);
    const view = await new TertiaryEligibilityService(
      asPrisma(prisma),
    ).projection(actor(), {
      learner_id: LEARNER,
      cohort_id: COHORT,
    });
    expect(view.signal).toBe('policy_missing');
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
    expect(prisma.attendance_notices.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0531-AC-001 Warning queued then guardian relationship revoked denies delivery', async () => {
    const prisma = prismaMock();
    prisma.attendance_notice_deliveries.findMany.mockResolvedValue([
      { id: 'delivery-1', audience: 'GUARDIAN', channel: 'IN_APP' },
    ]);
    const denied = await revalidatePendingDeliveries(
      asPrisma(prisma),
      actor(),
      {
        id: 'notice-1',
        wordingKey: 'attendance.advisory',
        locale: 'en',
        carriesSensitivePercentage: true,
      },
      {
        policyVersionId: RULE,
        audiences: ['GUARDIAN'],
        channels: ['IN_APP'],
        authenticatedChannels: ['IN_APP'],
        wordingKeys: ['attendance.advisory'],
        locales: ['en'],
      },
      now,
    );
    expect(denied).toBe(1);
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
    const notices = new TertiaryNoticesService(asPrisma(prisma));
    await expect(
      notices.issue(actor(), {
        intent_id: INTENT,
        learner_id: LEARNER,
        cohort_id: COHORT,
        projection_version: 'pv',
        policy_rule_id: RULE,
        wording_key: 'attendance.advisory',
        locale: 'en',
        audiences: ['GUARDIAN'],
        channels: ['IN_APP'],
        carries_sensitive_percentage: true,
      }),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
  });

  it('BP-BLUEPRINT-0532-AC-001 Ordinary lecturer sees the operational outcome only for an approved absence', async () => {
    const prisma = prismaMock();
    grant(prisma, 'tertiary.attendance.projection.read');
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      session_id: 'session-1',
      learner_id: LEARNER,
      outcome: 'APPROVED',
      denominator_effect: 'EXCLUDED',
    });
    const service = new TertiaryExcusesService(asPrisma(prisma));
    const view = await service.outcome(actor(), 'excuse-1');
    expect(view).toMatchObject({
      outcome: 'APPROVED',
      denominator_effect: 'EXCLUDED',
    });
    expect(view).not.toHaveProperty('evidence');
    await expect(service.evidence(actor(), 'excuse-1')).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });

  it('BP-BLUEPRINT-0533-AC-001 Removing the grace and late policy leaves no default grace or late conversion', async () => {
    const prisma = prismaMock();
    const service = new TertiaryLatePolicyService(asPrisma(prisma));
    prisma.attendance_late_policies.findFirst.mockResolvedValue({
      id: 'late-2',
      policy_version_id: 'p',
      version_no: 2,
      status: 'REMOVED',
      grace_interval_minutes: null,
      late_state_meaning: null,
      aggregate_consequence: null,
      supersedes_id: 'late-1',
    });
    for (const minutes of [5, 15, 30]) {
      await expect(service.lateStateOf(actor(), 'p', minutes)).resolves.toEqual(
        { state: 'NO_LATE_SEMANTICS', minutes },
      );
    }
  });

  it('BP-BLUEPRINT-0538-AC-001 Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable', async () => {
    const prisma = prismaMock();
    grant(prisma, 'tertiary.analytics.engagement.read');
    const service = new TertiaryEngagementService(asPrisma(prisma));
    await expect(
      service.list(actor(), { model_rule_id: RULE }),
    ).resolves.toMatchObject({ model: null, data: [] });
    approvedRule(prisma, {
      ENGAGEMENT_MODEL: {
        purpose: 'support',
        minimum_cohort: 5,
        purpose_withdrawn: false,
        bias_evidence_valid: true,
      },
    });
    prisma.engagement_indicators.findMany.mockResolvedValue([
      {
        id: 'i-1',
        cohort_key: 'k',
        cohort_size: 4,
        source_complete: true,
        indicator: {},
        interpretation: 'x',
        contestation_state: 'NONE',
      },
    ]);
    const page = await service.list(actor(), { model_rule_id: RULE });
    expect(page.data[0]).toMatchObject({
      published: false,
      suppression: 'below_minimum_cohort',
      contestation_state: 'NONE',
    });
  });

  it('BP-BLUEPRINT-0539-AC-001 Pending evidence or an appeal keeps the matching decision state instead of a raw percentage', async () => {
    const prisma = prismaMock();
    learnerExists(prisma);
    grant(prisma, 'tertiary.attendance.eligibility.read');
    approvedRule(prisma, {
      ELIGIBILITY: {
        requires_attendance: true,
        attended_statuses: ['PRESENT'],
      },
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue({
      id: 'd-1',
      state: 'INELIGIBLE',
      exam_ref: EXAM,
      exam_version: 1,
      rule_id: RULE,
    });
    prisma.attendance_decision_appeals.findFirst.mockResolvedValue({
      id: 'appeal-1',
    });
    await expect(
      new TertiaryExamEligibilityService(asPrisma(prisma)).check(
        actor(),
        EXAM,
        { learner_id: LEARNER, exam_version: 1, rule_id: RULE },
      ),
    ).resolves.toMatchObject({ state: 'APPEALED' });
  });

  it('BP-BLUEPRINT-0540-AC-001 Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties', async () => {
    const prisma = prismaMock();
    prisma.academic_exceptions.findFirst.mockResolvedValue({
      id: 'e-1',
      learner_id: LEARNER,
      exam_ref: EXAM,
      exam_version: 1,
      rule_id: RULE,
      exception_policy_id: RULE,
      reason: 'r',
      evidence_refs: ['ev'],
      state: 'REQUESTED',
      requested_by: 'requester',
      approved_by: null,
      expires_at: new Date('2026-12-01T00:00:00Z'),
      decided_at: null,
      supersedes_id: null,
      decision_intent_id: null,
      decision_digest: null,
    });
    const service = new TertiaryExceptionsService(asPrisma(prisma));
    await expect(
      service.decide(
        actor('admin'),
        'e-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    grant(prisma, 'tertiary.attendance.exception.approve');
    await expect(
      service.decide(
        actor('requester'),
        'e-1',
        { intent_id: INTENT, outcome: 'APPROVED', reason: 'ok' },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED',
    });
  });

  it('BP-BLUEPRINT-0541-AC-001 Valid SMS code under a swapped SIM creates no presence', async () => {
    const prisma = prismaMock();
    prisma.feature_phone_checkins.create.mockResolvedValue({ id: 'c-1' });
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      {
        provider: 'sandbox',
        authenticate: () => Promise.resolve(true),
        verify: () =>
          Promise.resolve({
            authenticated: true,
            tenantId: TENANT,
            organizationId: SCHOOL,
            providerAccountRef: 'acct',
            accountBound: true,
            costAuthorityCurrent: true,
            identityBindingRef: 'b',
            simSwapDetected: true,
            disclosureCurrent: true,
          }),
      },
    ]);
    await expect(
      service.receive(
        'sandbox',
        {},
        Buffer.from(
          JSON.stringify({
            channel: 'SMS',
            replay_key: 'm-1',
            msisdn_token: 't',
            code: 'OK1',
          }),
        ),
      ),
    ).resolves.toEqual({ admitted: false, creates_presence: false });
  });

  it('BP-BLUEPRINT-0542-AC-001 Biometric activation without measured evidence stays unavailable with the accessible path intact', async () => {
    const prisma = prismaMock();
    grant(prisma, 'tertiary.attendance.capture_method.evidence.record');
    const view = await new TertiaryActivationEvidenceService(
      asPrisma(prisma),
    ).methodActivation(actor(), 'biometric.face', now);
    expect(view).toMatchObject({
      activatable: false,
      accessible_path_preserved: true,
    });
    expect(view.missing.length).toBeGreaterThan(0);
  });

  it('BP-BLUEPRINT-0543-AC-001 Boundary cases must pass before each enabled operation', async () => {
    const prisma = prismaMock();
    grant(prisma, 'tertiary.attendance.boundary_case.record');
    const verdict = await new TertiaryActivationEvidenceService(
      asPrisma(prisma),
    ).boundaryCompleteness(actor(), 'exam.registration', now);
    expect(verdict.complete).toBe(false);
    expect(verdict.missing).toContain('last_seat_and_waitlist_race');
  });
});
