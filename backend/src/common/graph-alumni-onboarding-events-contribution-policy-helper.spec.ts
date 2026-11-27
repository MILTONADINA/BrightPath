import { ErrorCode } from './errors/error-codes';
import type { AlumniOecCapability } from './capabilities/alumni-onboarding-events-contribution.capabilities';
import {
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
  thanksDispatchVerdict,
  type BindingFacts,
} from './graph-alumni-onboarding-events-contribution-policy-helper';

const caps = (...c: AlumniOecCapability[]) => new Set<AlumniOecCapability>(c);
const NOW = new Date('2026-11-10T12:00:00Z');
const LATER = new Date('2026-11-13T12:00:00Z');

const binding = (over: Partial<BindingFacts> = {}): BindingFacts => ({
  invitationState: 'ISSUED',
  expiresAt: LATER,
  now: NOW,
  claimAttempts: 0,
  eligibilityState: 'INVITED',
  ceremonySubjectMatchesGraduate: true,
  principalBoundToOtherGraduate: false,
  graduateBoundToOtherPrincipal: false,
  ...over,
});

const settlement = {
  authentic: true,
  currency: 'KES',
  settledMinor: 1_000_000n,
  refundedMinor: 0n,
};
const fund = {
  status: 'ACTIVE' as const,
  currency: 'KES',
  purposeRef: 'purpose-a',
  version: 1,
};
const request = (amountMinor: bigint, over = {}) => ({
  currency: 'KES',
  purposeRef: 'purpose-a',
  amountMinor,
  fundVersion: 1,
  ...over,
});

describe('graph-alumni-onboarding-events-contribution policy', () => {
  it('BP-BLUEPRINT-0708-AC-001 Graduation with an ignored invitation creates no searchable profile', () => {
    expect(
      eligibilityVerdict({
        awardPublished: true,
        purposeRef: 'p',
        legalBasisRef: 'l',
      }).ok,
    ).toBe(true);
    // Second graduation: no purpose or legal basis -> no eligibility, no invitation.
    expect(
      eligibilityVerdict({
        awardPublished: true,
        purposeRef: null,
        legalBasisRef: 'l',
      }),
    ).toEqual({
      ok: false,
      code: ErrorCode.ALUMNI_ELIGIBILITY_PURPOSE_MISSING,
    });
    // Third graduation: unverified destination -> no invitation.
    expect(
      invitationIssueVerdict({
        eligibilityState: 'ELIGIBLE',
        destinationVerified: false,
        channelConsented: true,
        issuedInWindow: 0,
      }),
    ).toMatchObject({
      ok: false,
      code: ErrorCode.ALUMNI_INVITATION_DESTINATION_UNVERIFIED,
    });
    for (const outcome of [
      'DECLINED',
      'EXPIRED',
      'BOUNCED',
      'WITHDRAWN',
    ] as const) {
      const verdict = invitationOutcomeTransition('INVITED', outcome);
      expect(verdict).toEqual({
        ok: true,
        value: { next: outcome, createsSearchableProfile: false },
      });
    }
  });

  it('BP-BLUEPRINT-0709-AC-001 Swapped or expired invitation cannot bind a wrong or second alumnus', () => {
    expect(bindingVerdict(binding()).ok).toBe(true);
    expect(
      bindingVerdict(binding({ ceremonySubjectMatchesGraduate: false })),
    ).toMatchObject({
      code: ErrorCode.ALUMNI_BINDING_REFUSED,
    });
    expect(bindingVerdict(binding({ expiresAt: NOW }))).toMatchObject({
      code: ErrorCode.ALUMNI_INVITATION_EXPIRED,
    });
    expect(
      bindingVerdict(binding({ invitationState: 'ACCEPTED' })),
    ).toMatchObject({
      code: ErrorCode.ALUMNI_INVITATION_REPLAYED,
    });
    expect(
      bindingVerdict(binding({ graduateBoundToOtherPrincipal: true })),
    ).toMatchObject({
      code: ErrorCode.ALUMNI_BINDING_DUPLICATE,
    });
    expect(
      bindingVerdict(binding({ eligibilityState: 'WITHDRAWN' })),
    ).toMatchObject({
      code: ErrorCode.ALUMNI_BINDING_REFUSED,
    });
    const choice = fieldChoiceVerdict({
      field: 'city',
      catalogueFields: ['city'],
      audience: 'ALUMNI',
      catalogueAudiences: ['ALUMNI'],
      suppliedByGraduate: true,
    });
    expect(choice).toEqual({
      ok: true,
      value: { effectiveAudience: 'PRIVATE', requiresReview: true },
    });
    expect(
      publicationReviewVerdict({
        reviewerCapabilities: caps(),
        reviewerIsSubject: false,
        choiceVersion: 1,
        expectedVersion: 1,
      }).ok,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 Fund allocation conserves headroom under race with refund', () => {
    // Serialized under the settlement lock: the refund has landed first.
    const afterRefund = { ...settlement, refundedMinor: 400_000n };
    expect(
      allocationVerdict({
        settlement: afterRefund,
        fund,
        netAllocatedMinor: 500_000n,
        request: request(200_000n),
      }),
    ).toEqual({ ok: false, code: ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED });
    expect(
      allocationVerdict({
        settlement: afterRefund,
        fund,
        netAllocatedMinor: 500_000n,
        request: request(100_000n),
      }),
    ).toEqual({ ok: true, value: { headroomAfterMinor: 0n } });
    for (const bad of [{ currency: 'UGX' }, { purposeRef: 'other' }]) {
      expect(
        allocationVerdict({
          settlement,
          fund,
          netAllocatedMinor: 0n,
          request: request(1n, bad),
        }),
      ).toMatchObject({ code: ErrorCode.FINANCE_FUND_MISMATCH });
    }
    expect(
      allocationVerdict({
        settlement,
        fund,
        netAllocatedMinor: 0n,
        request: request(1n, { fundVersion: 0 }),
      }),
    ).toMatchObject({ code: ErrorCode.ALUMNI_VERSION_STALE });
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-001 Contribution reconciles to one exact settlement and one ledger state', () => {
    expect(
      allocationVerdict({
        settlement: { ...settlement, authentic: false },
        fund,
        netAllocatedMinor: 0n,
        request: request(1n),
      }),
    ).toMatchObject({ code: ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC });
    expect(
      correctionVerdict({
        original: {
          fundId: 'f1',
          amountMinor: 300n,
          netOfCorrectionsMinor: 300n,
        },
        deltaMinor: -400n,
        headroomMinor: 0n,
      }).ok,
    ).toBe(false);
    const facts = [
      { id: 'a1', fundId: 'f1', amountMinor: 300n, correctsId: null },
      { id: 'c1', fundId: 'f1', amountMinor: -100n, correctsId: 'a1' },
    ];
    // Receipts and reports call the same projection: identical ledger state.
    expect(ledgerProjection(facts)).toEqual(
      ledgerProjection([...facts].reverse()),
    );
    expect(ledgerProjection(facts).get('f1')).toBe(200n);
  });

  it('BP-BLUEPRINT-0711-AC-001 A missed mentorship session is not a completed contribution', () => {
    const base = {
      familyState: 'OFFERED',
      offerVersion: 1,
      expectedOfferVersion: 1,
      alreadyAccepted: false,
    };
    expect(
      serviceAcceptVerdict({
        ...base,
        actorCapabilities: caps('alumni.contribution.accept'),
        actorIsOfferingAlumnus: true,
      }),
    ).toMatchObject({ code: ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED });
    expect(
      serviceAcceptVerdict({
        ...base,
        actorCapabilities: caps(),
        actorIsOfferingAlumnus: false,
      }),
    ).toMatchObject({ code: ErrorCode.ALUMNI_CAPABILITY_MISSING });
    expect(
      serviceScheduleVerdict({
        actorCapabilities: caps('alumni.contribution.schedule'),
        hasAcceptance: true,
        familyState: 'OFFERED',
      }).ok,
    ).toBe(true);
    expect(
      serviceCompletionVerdict({
        actorCapabilities: caps('alumni.contribution.verify'),
        actorIsOfferingAlumnus: false,
        familyState: 'SCHEDULED',
        outcome: 'MISSED',
        evidenceRef: 'ev-1',
      }),
    ).toEqual({ ok: true, value: { nextState: 'SCHEDULED' } });
    expect(
      contributionIndeterminateAgeSeconds(
        'SCHEDULED',
        new Date(NOW.getTime() - 60_000),
        NOW,
      ),
    ).toBe(60);
  });

  it('BP-BLUEPRINT-0712-AC-001 Publish an event and deny invitations after consent withdrawal', () => {
    const version = {
      version: 2,
      state: 'DRAFT',
      audienceRuleVersionId: 'rule-1',
      windowStart: NOW,
      windowEnd: LATER,
      capacity: 50,
      providerSessionRef: null,
    };
    const publish = (over = {}) =>
      eventPublishVerdict({
        actorCapabilities: caps('alumni.event.publish'),
        version,
        requestedVersion: 2,
        derivedAudienceSize: 10,
        providerAdmitted: false,
        ...over,
      });
    expect(publish().ok).toBe(true);
    expect(publish({ requestedVersion: 1 })).toMatchObject({
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
    expect(publish({ actorCapabilities: caps() }).ok).toBe(false);
    expect(
      publish({ version: { ...version, providerSessionRef: 'provider-x' } }),
    ).toMatchObject({ code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED });
    expect(
      invitationDispatchVerdict({
        recipientInDerivedAudience: true,
        communicationConsentCurrent: false,
      }),
    ).toEqual({
      ok: false,
      code: ErrorCode.ALUMNI_CONSENT_MISSING,
      signal: 'alumni_invitation_denied',
    });
  });

  it('BP-BLUEPRINT-0713-AC-001 Attendance does not authorize media, feedback or messages', () => {
    expect(permissionsFromParticipation()).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    expect(
      feedbackVerdict({
        grant: null,
        eventId: 'e',
        participantId: 'p',
        alreadyResponded: false,
      }),
    ).toMatchObject({ ok: false, code: ErrorCode.ALUMNI_CONSENT_MISSING });
  });

  it('BP-BLUEPRINT-0713-ATTENDANCE-AC-001 Attendance is decided from check-in evidence with retained history', () => {
    const decide = (over = {}) =>
      attendanceVerdict({
        deciderCapabilities: caps('alumni.event.attendance'),
        evidenceForParticipant: 1,
        eventVersionMatches: true,
        currentDecisionVersion: 0,
        expectedDecisionVersion: 0,
        reason: 'Checked in at the gate',
        ...over,
      });
    expect(decide().ok).toBe(true);
    expect(decide({ evidenceForParticipant: 0 })).toMatchObject({
      code: ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED,
    });
    expect(
      decide({ deciderCapabilities: caps('alumni.event.operate') }),
    ).toMatchObject({
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
    expect(decide({ eventVersionMatches: false }).ok).toBe(false);
    expect(decide({ currentDecisionVersion: 1 })).toMatchObject({
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
  });

  it('BP-BLUEPRINT-0713-FRESH024-AC-001 Check-in and corrected attendance opt nobody into feedback, media or messages', () => {
    expect(
      checkInVerdict({
        operatorCapabilities: caps('alumni.event.operate'),
        eventMatches: true,
        versionMatches: true,
        participantRegistered: true,
      }).ok,
    ).toBe(true);
    expect(permissionsFromParticipation().media).toBe(false);
    expect(
      mediaPublishVerdict({
        actorCapabilities: caps(
          'alumni.event.operate',
          'alumni.event.attendance',
        ),
        actorIsDraftPublisher: true,
        draftAudience: 'A',
        requestedAudience: 'A',
        draftVersion: 1,
        requestedVersion: 1,
        subjectsWithoutCurrentConsent: 0,
      }).ok,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0713-CHECKIN-AC-001 Check-in evidence is idempotent, scoped and correctable', () => {
    const base = {
      operatorCapabilities: caps('alumni.event.operate'),
      eventMatches: true,
      versionMatches: true,
      participantRegistered: true,
    };
    expect(checkInVerdict({ ...base, eventMatches: false })).toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(checkInVerdict({ ...base, participantRegistered: false }).ok).toBe(
      false,
    );
    expect(
      checkInVerdict({ ...base, operatorCapabilities: caps() }),
    ).toMatchObject({
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  });

  it('BP-BLUEPRINT-0713-MEDIA-AC-001 Media publishes only with publisher authority and current subject consent', () => {
    const publish = (over = {}) =>
      mediaPublishVerdict({
        actorCapabilities: caps('alumni.event.media.publish'),
        actorIsDraftPublisher: true,
        draftAudience: 'ALUMNI',
        requestedAudience: 'ALUMNI',
        draftVersion: 1,
        requestedVersion: 1,
        subjectsWithoutCurrentConsent: 0,
        ...over,
      });
    expect(publish().ok).toBe(true);
    expect(publish({ subjectsWithoutCurrentConsent: 1 })).toEqual({
      ok: false,
      code: ErrorCode.ALUMNI_CONSENT_MISSING,
      signal: 'event_media_denied',
    });
    expect(publish({ requestedAudience: 'PUBLIC' })).toMatchObject({
      signal: 'event_media_denied',
    });
    expect(publish({ actorIsDraftPublisher: false }).ok).toBe(false);
  });

  it('BP-BLUEPRINT-0713-SURVEY-AC-001 Feedback requires the exact grant and excludes withdrawn participants', () => {
    const grant = {
      eventId: 'e',
      participantId: 'p',
      purpose: 'EVENT_FEEDBACK',
      withdrawnAt: null,
    };
    expect(
      feedbackVerdict({
        grant,
        eventId: 'e',
        participantId: 'p',
        alreadyResponded: false,
      }).ok,
    ).toBe(true);
    expect(
      feedbackVerdict({
        grant,
        eventId: 'e',
        participantId: 'p',
        alreadyResponded: true,
      }),
    ).toMatchObject({ code: ErrorCode.ALUMNI_INTENT_REUSED });
    expect(
      feedbackVerdict({
        grant: { ...grant, withdrawnAt: NOW },
        eventId: 'e',
        participantId: 'p',
        alreadyResponded: false,
      }),
    ).toMatchObject({ code: ErrorCode.ALUMNI_CONSENT_MISSING });
    expect(
      feedbackVerdict({
        grant,
        eventId: 'other',
        participantId: 'p',
        alreadyResponded: false,
      }).ok,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0713-THANKS-AC-001 Thank-you needs separate author and dispatcher authority and fresh consent', () => {
    const dispatch = (over = {}) =>
      thanksDispatchVerdict({
        dispatcherCapabilities: caps('alumni.event.thanks.dispatch'),
        dispatcherId: 'd',
        authorId: 'a',
        authorStillAuthorized: true,
        composedRecipientId: 'r',
        derivedRecipientId: 'r',
        composedPurposeApprovalId: 'pa',
        currentPurposeApprovalId: 'pa',
        consentCurrent: true,
        ...over,
      });
    expect(dispatch().ok).toBe(true);
    expect(dispatch({ dispatcherId: 'a' })).toMatchObject({
      code: ErrorCode.ALUMNI_EVENT_SEPARATION_REQUIRED,
    });
    expect(dispatch({ consentCurrent: false })).toMatchObject({
      code: ErrorCode.ALUMNI_CONSENT_MISSING,
    });
    expect(dispatch({ derivedRecipientId: 'other' })).toMatchObject({
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
    expect(dispatch({ authorStillAuthorized: false }).ok).toBe(false);
    expect(
      dispatch({ dispatcherCapabilities: caps('alumni.event.thanks.author') })
        .ok,
    ).toBe(false);
  });
});
