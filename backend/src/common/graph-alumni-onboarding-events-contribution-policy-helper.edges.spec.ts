import { ErrorCode } from './errors/error-codes';
import type { AlumniOecCapability } from './capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  allocationHeadroom,
  allocationVerdict,
  attendanceVerdict,
  bindingVerdict,
  checkInVerdict,
  contributionIndeterminateAgeSeconds,
  correctionVerdict,
  eligibilityVerdict,
  eventPublishVerdict,
  feedbackVerdict,
  fieldChoiceVerdict,
  hasCapability,
  invitationDispatchVerdict,
  invitationIssueVerdict,
  invitationOutcomeTransition,
  ledgerProjection,
  mediaPublishVerdict,
  permissionsFromParticipation,
  publicationReviewVerdict,
  serviceAcceptVerdict,
  serviceCompletionVerdict,
  serviceScheduleVerdict,
  thanksComposeVerdict,
  thanksDispatchVerdict,
  type BindingFacts,
  type EventVersionFacts,
} from './graph-alumni-onboarding-events-contribution-policy-helper';

type R = { ok: boolean; code?: ErrorCode; signal?: string };
const res = (r: R) => (r.ok ? 'OK' : r.code);
const sig = (r: R) => r.signal;
const caps = (...c: AlumniOecCapability[]) => new Set<AlumniOecCapability>(c);
const NOW = new Date('2026-06-01T12:00:00Z');

describe('hasCapability', () => {
  it('is exact membership', () => {
    expect(
      hasCapability(caps('alumni.event.publish'), 'alumni.event.publish'),
    ).toBe(true);
    expect(hasCapability(caps(), 'alumni.event.publish')).toBe(false);
  });
});

describe('eligibilityVerdict', () => {
  it('needs a published award, a purpose and a legal basis', () => {
    const ok = { awardPublished: true, purposeRef: 'p', legalBasisRef: 'l' };
    expect(res(eligibilityVerdict(ok))).toBe('OK');
    expect(res(eligibilityVerdict({ ...ok, awardPublished: false }))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    for (const patch of [
      { purposeRef: null },
      { legalBasisRef: null },
      { purposeRef: '' },
    ]) {
      const r = eligibilityVerdict({ ...ok, ...patch });
      expect(res(r)).toBe(ErrorCode.ALUMNI_ELIGIBILITY_PURPOSE_MISSING);
    }
  });
});

describe('invitationIssueVerdict', () => {
  const ok = {
    eligibilityState: 'ELIGIBLE' as const,
    destinationVerified: true,
    channelConsented: true,
    issuedInWindow: 0,
  };
  it('allows (re)issue for eligible, expired and bounced', () => {
    for (const s of ['ELIGIBLE', 'EXPIRED', 'BOUNCED'] as const) {
      expect(res(invitationIssueVerdict({ ...ok, eligibilityState: s }))).toBe(
        'OK',
      );
    }
  });
  it('denies other eligibility states with the generic signal', () => {
    for (const s of ['INVITED', 'DECLINED', 'WITHDRAWN', 'BOUND'] as const) {
      const r = invitationIssueVerdict({ ...ok, eligibilityState: s });
      expect(res(r)).toBe(ErrorCode.ALUMNI_VERSION_STALE);
      expect(sig(r)).toBe('alumni_invitation_denied');
    }
  });
  it('creates nothing for an unverified or unconsented destination', () => {
    for (const patch of [
      { destinationVerified: false },
      { channelConsented: false },
    ]) {
      const r = invitationIssueVerdict({ ...ok, ...patch });
      expect(res(r)).toBe(ErrorCode.ALUMNI_INVITATION_DESTINATION_UNVERIFIED);
      expect(sig(r)).toBe('alumni_invitation_denied');
    }
  });
  it('rate limits at the issue limit', () => {
    expect(res(invitationIssueVerdict({ ...ok, issuedInWindow: 2 }))).toBe(
      'OK',
    );
    expect(res(invitationIssueVerdict({ ...ok, issuedInWindow: 3 }))).toBe(
      ErrorCode.ALUMNI_INVITATION_RATE_LIMITED,
    );
  });
});

describe('invitationOutcomeTransition', () => {
  it('moves invited outcomes to the private state without a searchable profile', () => {
    for (const o of ['DECLINED', 'EXPIRED', 'BOUNCED', 'WITHDRAWN'] as const) {
      expect(invitationOutcomeTransition('INVITED', o)).toEqual({
        ok: true,
        value: { next: o, createsSearchableProfile: false },
      });
    }
  });
  it('withdrawal also applies to eligible and bound; the rest need an invitation', () => {
    expect(invitationOutcomeTransition('ELIGIBLE', 'WITHDRAWN').ok).toBe(true);
    expect(invitationOutcomeTransition('BOUND', 'WITHDRAWN').ok).toBe(true);
    expect(res(invitationOutcomeTransition('ELIGIBLE', 'DECLINED'))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
    expect(res(invitationOutcomeTransition('BOUND', 'EXPIRED'))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
    expect(res(invitationOutcomeTransition('DECLINED', 'WITHDRAWN'))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
  });
});

describe('bindingVerdict', () => {
  const facts = (o: Partial<BindingFacts> = {}): BindingFacts => ({
    invitationState: 'ISSUED',
    expiresAt: new Date('2026-06-02T00:00:00Z'),
    now: NOW,
    claimAttempts: 0,
    eligibilityState: 'INVITED',
    ceremonySubjectMatchesGraduate: true,
    principalBoundToOtherGraduate: false,
    graduateBoundToOtherPrincipal: false,
    ...o,
  });
  it('binds a live, matching invitation', () => {
    expect(res(bindingVerdict(facts()))).toBe('OK');
  });
  it('treats a replayed acceptance distinctly', () => {
    const r = bindingVerdict(facts({ invitationState: 'ACCEPTED' }));
    expect(res(r)).toBe(ErrorCode.ALUMNI_INVITATION_REPLAYED);
  });
  it('expires by state and exactly at the expiry instant', () => {
    expect(res(bindingVerdict(facts({ invitationState: 'REVOKED' })))).toBe(
      ErrorCode.ALUMNI_INVITATION_EXPIRED,
    );
    expect(res(bindingVerdict(facts({ expiresAt: NOW })))).toBe(
      ErrorCode.ALUMNI_INVITATION_EXPIRED,
    );
  });
  it('limits claim attempts', () => {
    expect(res(bindingVerdict(facts({ claimAttempts: 2 })))).toBe('OK');
    expect(res(bindingVerdict(facts({ claimAttempts: 3 })))).toBe(
      ErrorCode.ALUMNI_INVITATION_RATE_LIMITED,
    );
  });
  it('re-verifies eligibility and ceremony subject at acceptance', () => {
    expect(res(bindingVerdict(facts({ eligibilityState: 'WITHDRAWN' })))).toBe(
      ErrorCode.ALUMNI_BINDING_REFUSED,
    );
    const mismatch = bindingVerdict(
      facts({ ceremonySubjectMatchesGraduate: false }),
    );
    expect(res(mismatch)).toBe(ErrorCode.ALUMNI_BINDING_REFUSED);
    expect(sig(mismatch)).toBe('alumni_identity_conflict');
  });
  it('refuses a second binding in either direction', () => {
    for (const patch of [
      { principalBoundToOtherGraduate: true },
      { graduateBoundToOtherPrincipal: true },
    ]) {
      const r = bindingVerdict(facts(patch));
      expect(res(r)).toBe(ErrorCode.ALUMNI_BINDING_DUPLICATE);
      expect(sig(r)).toBe('alumni_identity_conflict');
    }
  });
});

describe('fieldChoiceVerdict', () => {
  const f = {
    field: 'employer',
    catalogueFields: ['employer'],
    audience: 'DIRECTORY',
    catalogueAudiences: ['DIRECTORY'],
    suppliedByGraduate: true,
  };
  it('records a wider audience but keeps it PRIVATE until review', () => {
    expect(fieldChoiceVerdict(f)).toEqual({
      ok: true,
      value: { effectiveAudience: 'PRIVATE', requiresReview: true },
    });
    expect(
      fieldChoiceVerdict({ ...f, audience: 'PRIVATE', catalogueAudiences: [] }),
    ).toEqual({
      ok: true,
      value: { effectiveAudience: 'PRIVATE', requiresReview: false },
    });
  });
  it('denies uncatalogued fields, unsupplied fields and uncatalogued audiences', () => {
    for (const patch of [
      { field: 'salary' },
      { suppliedByGraduate: false },
      { audience: 'WORLD' },
    ]) {
      const r = fieldChoiceVerdict({ ...f, ...patch });
      expect(res(r)).toBe(ErrorCode.ALUMNI_FIELD_NOT_PERMITTED);
      expect(sig(r)).toBe('field_disclosure_denied');
    }
  });
});

describe('publicationReviewVerdict', () => {
  const f = {
    reviewerCapabilities: caps('alumni.field.publication.review'),
    reviewerIsSubject: false,
    choiceVersion: 2,
    expectedVersion: 2,
  };
  it('allows an independent reviewer on the current version', () => {
    expect(res(publicationReviewVerdict(f))).toBe('OK');
  });
  it('denies a missing capability and self-review identically', () => {
    for (const patch of [
      { reviewerCapabilities: caps() },
      { reviewerIsSubject: true },
    ]) {
      const r = publicationReviewVerdict({ ...f, ...patch });
      expect(res(r)).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
      expect(sig(r)).toBe('field_disclosure_denied');
    }
  });
  it('denies a stale choice version', () => {
    expect(res(publicationReviewVerdict({ ...f, choiceVersion: 1 }))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
  });
});

describe('fund allocation', () => {
  const settlement = {
    authentic: true,
    currency: 'KES',
    settledMinor: 1000n,
    refundedMinor: 100n,
  };
  const fund = {
    status: 'ACTIVE' as const,
    currency: 'KES',
    purposeRef: 'bursary',
    version: 4,
  };
  const request = {
    currency: 'KES',
    purposeRef: 'bursary',
    amountMinor: 300n,
    fundVersion: 4,
  };
  const base = {
    settlement: settlement as never,
    fund,
    netAllocatedMinor: 200n,
    request,
  };

  it('computes headroom as settled - refunded - net allocated', () => {
    expect(allocationHeadroom(settlement as never, 200n)).toBe(700n);
  });
  it('allows within headroom and reports what remains', () => {
    expect(allocationVerdict(base)).toEqual({
      ok: true,
      value: { headroomAfterMinor: 400n },
    });
    expect(
      allocationVerdict({
        ...base,
        request: { ...request, amountMinor: 700n },
      }),
    ).toEqual({
      ok: true,
      value: { headroomAfterMinor: 0n },
    });
  });
  it('refuses inauthentic or missing settlements and closed or missing funds', () => {
    expect(res(allocationVerdict({ ...base, settlement: null }))).toBe(
      ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC,
    );
    expect(
      res(
        allocationVerdict({
          ...base,
          settlement: { ...settlement, authentic: false } as never,
        }),
      ),
    ).toBe(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
    expect(res(allocationVerdict({ ...base, fund: null }))).toBe(
      ErrorCode.FINANCE_FUND_MISMATCH,
    );
    expect(
      res(allocationVerdict({ ...base, fund: { ...fund, status: 'CLOSED' } })),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
  });
  it('refuses currency or purpose mismatches against fund and settlement', () => {
    expect(
      res(
        allocationVerdict({
          ...base,
          request: { ...request, currency: 'UGX' },
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      res(allocationVerdict({ ...base, fund: { ...fund, currency: 'UGX' } })),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      res(
        allocationVerdict({
          ...base,
          request: { ...request, purposeRef: 'other' },
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      res(
        allocationVerdict({
          ...base,
          settlement: { ...settlement, currency: 'UGX' } as never,
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
  });
  it('refuses a stale fund version, non-positive amounts and anything above headroom whole', () => {
    expect(
      res(
        allocationVerdict({ ...base, request: { ...request, fundVersion: 3 } }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      res(
        allocationVerdict({
          ...base,
          request: { ...request, amountMinor: 0n },
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      res(
        allocationVerdict({
          ...base,
          request: { ...request, amountMinor: -5n },
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
    expect(
      res(
        allocationVerdict({
          ...base,
          request: { ...request, amountMinor: 701n },
        }),
      ),
    ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
  });
  describe('correctionVerdict', () => {
    const original = {
      fundId: 'f',
      amountMinor: 500n,
      netOfCorrectionsMinor: 500n,
    };
    it('allows a bounded signed delta', () => {
      expect(
        res(
          correctionVerdict({ original, deltaMinor: -500n, headroomMinor: 0n }),
        ),
      ).toBe('OK');
      expect(
        res(
          correctionVerdict({ original, deltaMinor: 50n, headroomMinor: 50n }),
        ),
      ).toBe('OK');
    });
    it('refuses a missing original, zero delta, going negative, and exceeding headroom', () => {
      expect(
        res(
          correctionVerdict({
            original: null,
            deltaMinor: 1n,
            headroomMinor: 9n,
          }),
        ),
      ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(
        res(correctionVerdict({ original, deltaMinor: 0n, headroomMinor: 9n })),
      ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
      expect(
        res(
          correctionVerdict({ original, deltaMinor: -501n, headroomMinor: 9n }),
        ),
      ).toBe(ErrorCode.FINANCE_FUND_MISMATCH);
      expect(
        res(
          correctionVerdict({ original, deltaMinor: 51n, headroomMinor: 50n }),
        ),
      ).toBe(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
    });
  });
  describe('ledgerProjection', () => {
    it('attributes corrections to the original fund and drops orphans', () => {
      const totals = ledgerProjection([
        { id: 'a1', fundId: 'f1', amountMinor: 500n, correctsId: null },
        { id: 'a2', fundId: 'f2', amountMinor: 100n, correctsId: null },
        { id: 'c1', fundId: 'ignored', amountMinor: -200n, correctsId: 'a1' },
        { id: 'c2', fundId: 'f9', amountMinor: 999n, correctsId: 'missing' },
      ]);
      expect(Object.fromEntries(totals)).toEqual({ f1: 300n, f2: 100n });
    });
  });
});

describe('service lifecycle', () => {
  const accept = {
    actorCapabilities: caps('alumni.contribution.accept'),
    actorIsOfferingAlumnus: false,
    familyState: 'OFFERED',
    offerVersion: 1,
    expectedOfferVersion: 1,
    alreadyAccepted: false,
  };
  it('accept: allows a fresh offer by an independent holder', () => {
    expect(res(serviceAcceptVerdict(accept))).toBe('OK');
  });
  it('accept: refuses missing capability, self-acceptance and stale states', () => {
    expect(
      res(serviceAcceptVerdict({ ...accept, actorCapabilities: caps() })),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      res(serviceAcceptVerdict({ ...accept, actorIsOfferingAlumnus: true })),
    ).toBe(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
    for (const patch of [
      { familyState: 'SCHEDULED' },
      { alreadyAccepted: true },
      { offerVersion: 2 },
    ]) {
      expect(res(serviceAcceptVerdict({ ...accept, ...patch }))).toBe(
        ErrorCode.ALUMNI_VERSION_STALE,
      );
    }
  });
  const sched = {
    actorCapabilities: caps('alumni.contribution.schedule'),
    hasAcceptance: true,
    familyState: 'OFFERED',
  };
  it('schedule: needs capability, an acceptance and an offered family', () => {
    expect(res(serviceScheduleVerdict(sched))).toBe('OK');
    expect(
      res(serviceScheduleVerdict({ ...sched, actorCapabilities: caps() })),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      res(serviceScheduleVerdict({ ...sched, hasAcceptance: false })),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      res(serviceScheduleVerdict({ ...sched, familyState: 'SCHEDULED' })),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });
  const done = {
    actorCapabilities: caps('alumni.contribution.verify'),
    actorIsOfferingAlumnus: false,
    familyState: 'SCHEDULED',
    outcome: 'PERFORMED' as const,
    evidenceRef: 'ev-1',
  };
  it('completion: only performed, evidenced service completes; missed or unproved stays scheduled', () => {
    expect(serviceCompletionVerdict(done)).toEqual({
      ok: true,
      value: { nextState: 'COMPLETED_EVIDENCED' },
    });
    for (const outcome of ['MISSED', 'UNPROVED'] as const) {
      expect(serviceCompletionVerdict({ ...done, outcome })).toEqual({
        ok: true,
        value: { nextState: 'SCHEDULED' },
      });
    }
  });
  it('completion: refuses missing capability, conflicts, wrong state and missing evidence', () => {
    expect(
      res(serviceCompletionVerdict({ ...done, actorCapabilities: caps() })),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      res(serviceCompletionVerdict({ ...done, actorIsOfferingAlumnus: true })),
    ).toBe(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
    expect(
      res(serviceCompletionVerdict({ ...done, familyState: 'OFFERED' })),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(res(serviceCompletionVerdict({ ...done, evidenceRef: null }))).toBe(
      ErrorCode.ALUMNI_CONTRIBUTION_EVIDENCE_REQUIRED,
    );
  });
  it('indeterminate age counts seconds only for scheduled work and never goes negative', () => {
    expect(
      contributionIndeterminateAgeSeconds(
        'SCHEDULED',
        new Date('2026-06-01T11:00:00Z'),
        NOW,
      ),
    ).toBe(3600);
    expect(
      contributionIndeterminateAgeSeconds(
        'SCHEDULED',
        new Date('2026-06-01T13:00:00Z'),
        NOW,
      ),
    ).toBe(0);
    expect(
      contributionIndeterminateAgeSeconds(
        'OFFERED',
        new Date('2026-06-01T11:00:00Z'),
        NOW,
      ),
    ).toBeNull();
    expect(
      contributionIndeterminateAgeSeconds('SCHEDULED', null, NOW),
    ).toBeNull();
  });
});

describe('events', () => {
  const version = (o: Partial<EventVersionFacts> = {}): EventVersionFacts => ({
    version: 3,
    state: 'DRAFT',
    audienceRuleVersionId: 'rule1',
    windowStart: new Date('2026-07-01T09:00:00Z'),
    windowEnd: new Date('2026-07-01T11:00:00Z'),
    capacity: 50,
    providerSessionRef: null,
    ...o,
  });
  const publish = (o: Record<string, unknown> = {}) =>
    ({
      actorCapabilities: caps('alumni.event.publish'),
      version: version(),
      requestedVersion: 3,
      derivedAudienceSize: 10,
      providerAdmitted: false,
      ...o,
    }) as Parameters<typeof eventPublishVerdict>[0];

  it('publishes a complete, current version', () => {
    expect(res(eventPublishVerdict(publish()))).toBe('OK');
  });
  it('refuses missing capability, missing version and stale request in order', () => {
    expect(
      res(
        eventPublishVerdict(
          publish({ actorCapabilities: caps(), version: null }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(res(eventPublishVerdict(publish({ version: null })))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(res(eventPublishVerdict(publish({ requestedVersion: 2 })))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
  });
  it.each([
    ['no audience rule', { version: version({ audienceRuleVersionId: null }) }],
    ['unknown audience size', { derivedAudienceSize: null }],
    ['no window start', { version: version({ windowStart: null }) }],
    ['no window end', { version: version({ windowEnd: null }) }],
    [
      'window ends at start',
      { version: version({ windowEnd: new Date('2026-07-01T09:00:00Z') }) },
    ],
    ['no capacity', { version: version({ capacity: null }) }],
    ['zero capacity', { version: version({ capacity: 0 }) }],
  ])('refuses publication with %s', (_n, patch) => {
    expect(res(eventPublishVerdict(publish(patch)))).toBe(
      ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    );
  });
  it('refuses an unadmitted provider session only when one is declared', () => {
    expect(
      res(
        eventPublishVerdict(
          publish({ version: version({ providerSessionRef: 's1' }) }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_PROVIDER_UNADMITTED);
    expect(
      res(
        eventPublishVerdict(
          publish({
            version: version({ providerSessionRef: 's1' }),
            providerAdmitted: true,
          }),
        ),
      ),
    ).toBe('OK');
  });
  it('rechecks consent and audience at dispatch', () => {
    expect(
      res(
        invitationDispatchVerdict({
          recipientInDerivedAudience: true,
          communicationConsentCurrent: true,
        }),
      ),
    ).toBe('OK');
    for (const patch of [
      { recipientInDerivedAudience: false },
      { communicationConsentCurrent: false },
    ]) {
      const r = invitationDispatchVerdict({
        recipientInDerivedAudience: true,
        communicationConsentCurrent: true,
        ...patch,
      });
      expect(res(r)).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
      expect(sig(r)).toBe('alumni_invitation_denied');
    }
  });
});

describe('participation derives no disclosure', () => {
  it('is all false', () => {
    expect(permissionsFromParticipation()).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
  });
  const checkIn = {
    operatorCapabilities: caps('alumni.event.operate'),
    eventMatches: true,
    versionMatches: true,
    participantRegistered: true,
  };
  it('check-in needs capability, a matching registered participant and version', () => {
    expect(res(checkInVerdict(checkIn))).toBe('OK');
    expect(
      res(checkInVerdict({ ...checkIn, operatorCapabilities: caps() })),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(res(checkInVerdict({ ...checkIn, eventMatches: false }))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(
      res(checkInVerdict({ ...checkIn, participantRegistered: false })),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(res(checkInVerdict({ ...checkIn, versionMatches: false }))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
  });
  const attend = {
    deciderCapabilities: caps('alumni.event.attendance'),
    evidenceForParticipant: 1,
    eventVersionMatches: true,
    currentDecisionVersion: 0,
    expectedDecisionVersion: 0,
    reason: 'scanned',
  };
  it('attendance needs evidence and a reason; registration alone never marks anyone', () => {
    expect(res(attendanceVerdict(attend))).toBe('OK');
    expect(
      res(attendanceVerdict({ ...attend, deciderCapabilities: caps() })),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      res(attendanceVerdict({ ...attend, eventVersionMatches: false })),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      res(attendanceVerdict({ ...attend, evidenceForParticipant: 0 })),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(res(attendanceVerdict({ ...attend, reason: '   ' }))).toBe(
      ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED,
    );
    expect(
      res(attendanceVerdict({ ...attend, currentDecisionVersion: 1 })),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });
});

describe('media, feedback, thanks', () => {
  const media = {
    actorCapabilities: caps('alumni.event.media.publish'),
    actorIsDraftPublisher: true,
    draftAudience: 'PARTICIPANTS',
    requestedAudience: 'PARTICIPANTS',
    draftVersion: 1,
    requestedVersion: 1,
    subjectsWithoutCurrentConsent: 0,
  };
  it('media publishes only for the draft publisher, same audience and version, with consent', () => {
    expect(res(mediaPublishVerdict(media))).toBe('OK');
    const denied = mediaPublishVerdict({ ...media, actorCapabilities: caps() });
    expect(res(denied)).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(sig(denied)).toBe('event_media_denied');
    for (const patch of [
      { actorIsDraftPublisher: false },
      { requestedAudience: 'WORLD' },
      { requestedVersion: 2 },
    ]) {
      expect(res(mediaPublishVerdict({ ...media, ...patch }))).toBe(
        ErrorCode.ALUMNI_VERSION_STALE,
      );
    }
    expect(
      res(mediaPublishVerdict({ ...media, subjectsWithoutCurrentConsent: 1 })),
    ).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
  });

  const grant = {
    eventId: 'e1',
    participantId: 'p1',
    purpose: 'EVENT_FEEDBACK',
    withdrawnAt: null,
  };
  const fb = {
    grant,
    eventId: 'e1',
    participantId: 'p1',
    alreadyResponded: false,
  };
  it('feedback needs the exact current grant and refuses a second response', () => {
    expect(res(feedbackVerdict(fb))).toBe('OK');
    for (const g of [
      null,
      { ...grant, eventId: 'e2' },
      { ...grant, participantId: 'p2' },
      { ...grant, purpose: 'MARKETING' },
      { ...grant, withdrawnAt: new Date() },
    ]) {
      const r = feedbackVerdict({ ...fb, grant: g });
      expect(res(r)).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
      expect(sig(r)).toBe('purpose_grant_missing');
    }
    expect(res(feedbackVerdict({ ...fb, alreadyResponded: true }))).toBe(
      ErrorCode.ALUMNI_INTENT_REUSED,
    );
  });

  it('thanks compose needs capability and an eligible recipient', () => {
    const c = {
      authorCapabilities: caps('alumni.event.thanks.author'),
      recipientEligible: true,
    };
    expect(res(thanksComposeVerdict(c))).toBe('OK');
    expect(
      res(thanksComposeVerdict({ ...c, authorCapabilities: caps() })),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(res(thanksComposeVerdict({ ...c, recipientEligible: false }))).toBe(
      ErrorCode.ALUMNI_CONSENT_MISSING,
    );
  });

  const dispatch = {
    dispatcherCapabilities: caps('alumni.event.thanks.dispatch'),
    dispatcherId: 'd',
    authorId: 'a',
    authorStillAuthorized: true,
    composedRecipientId: 'r',
    derivedRecipientId: 'r',
    composedPurposeApprovalId: 'pa',
    currentPurposeApprovalId: 'pa',
    consentCurrent: true,
  };
  it('thanks dispatch separates author from dispatcher and rechecks everything at send time', () => {
    expect(res(thanksDispatchVerdict(dispatch))).toBe('OK');
    expect(
      res(
        thanksDispatchVerdict({ ...dispatch, dispatcherCapabilities: caps() }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(res(thanksDispatchVerdict({ ...dispatch, dispatcherId: 'a' }))).toBe(
      ErrorCode.ALUMNI_EVENT_SEPARATION_REQUIRED,
    );
    for (const patch of [
      { authorStillAuthorized: false },
      { derivedRecipientId: 'other' },
      { derivedRecipientId: null },
      { currentPurposeApprovalId: 'changed' },
      { currentPurposeApprovalId: null },
    ]) {
      expect(res(thanksDispatchVerdict({ ...dispatch, ...patch }))).toBe(
        ErrorCode.ALUMNI_VERSION_STALE,
      );
    }
    expect(
      res(thanksDispatchVerdict({ ...dispatch, consentCurrent: false })),
    ).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
  });
});
