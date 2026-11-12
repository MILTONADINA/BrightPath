import {
  ScopedConsentGrant,
  consentValid,
  queuedProcessingAdmitted,
} from './consent-scope.helper';
import {
  DisclosureAnalysis,
  anonymizationAllowed,
  differencingDenied,
  suppressSmallCohorts,
} from './disclosure-analysis.helper';

const now = new Date('2026-11-10T10:00:00Z');
const grant: ScopedConsentGrant = {
  subjectRef: 'learner-1',
  grantorRef: 'guardian-1',
  authority: 'REPRESENTATIVE',
  representativeRelationshipCurrent: true,
  ageBasis: 'MINOR',
  purpose: 'photo.publication.newsletter',
  fields: ['photo', 'first_name'],
  audience: 'school-community',
  noticeVersion: 'n-3',
  grantedAt: new Date('2026-11-01T00:00:00Z'),
  withdrawnAt: null,
};
const required = {
  purpose: grant.purpose,
  fields: ['photo'],
  audience: 'school-community',
  noticeVersion: 'n-3',
};

describe('FR-007 a consent-dependent operation needs a specific, versioned, authorised grant', () => {
  it('accepts the exact purpose, a field subset, the audience and current notice', () => {
    expect(consentValid(grant, required, now)).toEqual({ valid: true });
  });
  it.each([
    [{ purpose: 'marketing' }, 'CONSENT.PURPOSE.MISMATCH'],
    [{ audience: 'public' }, 'CONSENT.AUDIENCE.MISMATCH'],
    [{ fields: ['photo', 'surname'] }, 'CONSENT.FIELD.OUT_OF_SCOPE'],
    [{ noticeVersion: 'n-4' }, 'CONSENT.NOTICE.STALE'],
  ])('rejects %j', (over, code) => {
    expect(consentValid(grant, { ...required, ...over }, now)).toEqual({
      valid: false,
      code,
    });
  });
  it('a minor cannot self-grant; a lapsed representative relationship is invalid; unknown age is never adult', () => {
    const self = {
      ...grant,
      authority: 'SUBJECT' as const,
      grantorRef: 'learner-1',
    };
    expect(consentValid(self, required, now)).toMatchObject({
      code: 'CONSENT.AUTHORITY.INVALID',
    });
    const lapsed = { ...grant, representativeRelationshipCurrent: false };
    expect(consentValid(lapsed, required, now)).toMatchObject({
      code: 'CONSENT.AUTHORITY.INVALID',
    });
    const unknown = { ...grant, ageBasis: 'UNKNOWN' as const };
    expect(consentValid(unknown, required, now)).toMatchObject({
      code: 'CONSENT.AGE_BASIS.UNKNOWN',
    });
    expect(consentValid(null, required, now)).toMatchObject({
      code: 'CONSENT.GRANT.ABSENT',
    });
  });
});

describe('FR-008 / US-83.5 queued processing is re-checked at the boundary', () => {
  const queued = {
    purpose: grant.purpose,
    fields: ['photo'],
    audience: 'school-community',
    noticeVersionAtEnqueue: 'n-3',
    grantorRefAtEnqueue: 'guardian-1',
    lawfulException: null,
  };
  it('runs under the original valid scope', () => {
    expect(queuedProcessingAdmitted(grant, queued, now)).toEqual({
      run: true,
      basis: 'CONSENT',
    });
  });
  it('withdrawal before the queue runs stops it', () => {
    const withdrawn = {
      ...grant,
      withdrawnAt: new Date('2026-11-09T00:00:00Z'),
    };
    expect(queuedProcessingAdmitted(withdrawn, queued, now)).toEqual({
      run: false,
      code: 'CONSENT.GRANT.WITHDRAWN',
    });
  });
  it('a changed purpose or authority admits only the original scope', () => {
    const changed = { ...grant, purpose: 'photo.publication.website' };
    expect(queuedProcessingAdmitted(changed, queued, now)).toMatchObject({
      run: false,
    });
    const newGrantor = { ...grant, grantorRef: 'guardian-2' };
    expect(queuedProcessingAdmitted(newGrantor, queued, now)).toEqual({
      run: false,
      code: 'CONSENT.QUEUE.SCOPE_CHANGED',
    });
  });
  it('an independently authorised lawful exception stays explicit', () => {
    const withdrawn = {
      ...grant,
      withdrawnAt: new Date('2026-11-09T00:00:00Z'),
    };
    const excepted = {
      ...queued,
      lawfulException: {
        ref: 'legal:safeguarding:7',
        purpose: grant.purpose,
        authorisedBy: 'dpo',
      },
    };
    expect(queuedProcessingAdmitted(withdrawn, excepted, now)).toEqual({
      run: true,
      basis: 'LAWFUL_EXCEPTION',
      exceptionRef: 'legal:safeguarding:7',
    });
    const wrongPurpose = {
      ...excepted,
      lawfulException: { ...excepted.lawfulException, purpose: 'other' },
    };
    expect(queuedProcessingAdmitted(withdrawn, wrongPurpose, now).run).toBe(
      false,
    );
  });
});

describe('FR-009 / US-83.6 "anonymized" is earned by reviewed disclosure analysis', () => {
  const analysis: DisclosureAnalysis = {
    projectionId: 'attendance-by-grade-level',
    version: 1,
    cohortRef: 'school-a-2026',
    fields: ['grade_level', 'present_count'],
    joins: ['enrolments'],
    recipientContext: 'school-leadership',
    repeatedQueryBound: 3,
    minimumCohort: 10,
    authorRef: 'analyst-1',
    reviewerRef: 'reviewer-2',
    outcome: 'APPROVED',
  };
  const request = {
    projectionId: analysis.projectionId,
    cohortRef: analysis.cohortRef,
    fields: ['grade_level'],
    joins: ['enrolments'],
    recipientContext: 'school-leadership',
    priorOverlappingQueries: 0,
  };
  it('approves only the analysed scope', () => {
    expect(anonymizationAllowed(analysis, request)).toEqual({
      label: 'ANONYMIZED',
      minimumCohort: 10,
    });
  });
  it.each([
    [null, request, 'DISCLOSURE.ANALYSIS.MISSING'],
    [
      { ...analysis, reviewerRef: 'analyst-1' },
      request,
      'DISCLOSURE.ANALYSIS.NOT_INDEPENDENT',
    ],
    [
      { ...analysis, outcome: 'PENDING' as const },
      request,
      'DISCLOSURE.ANALYSIS.NOT_APPROVED',
    ],
    [
      analysis,
      { ...request, joins: ['guardians'] },
      'DISCLOSURE.SCOPE.NOT_ANALYSED',
    ],
    [
      analysis,
      { ...request, recipientContext: 'public' },
      'DISCLOSURE.SCOPE.NOT_ANALYSED',
    ],
    [
      analysis,
      { ...request, priorOverlappingQueries: 3 },
      'DISCLOSURE.QUERY_BOUND.EXCEEDED',
    ],
  ])('blocks the label (%#)', (a, r, code) => {
    expect(anonymizationAllowed(a, r)).toEqual({ label: 'RESTRICTED', code });
  });
  it('suppresses small cells with a complementary cell so the total cannot recover them', () => {
    const r = suppressSmallCohorts(
      [
        { key: 'g1', count: 3 },
        { key: 'g2', count: 40 },
        { key: 'g3', count: 12 },
      ],
      10,
    );
    expect(
      r.cells
        .filter((c) => c.suppressed)
        .map((c) => c.key)
        .sort(),
    ).toEqual(['g1', 'g3']);
    expect(r.denominator).toBe(55);
  });
  it('hides the denominator itself for a cohort below the minimum', () => {
    expect(
      suppressSmallCohorts([{ key: 'a', count: 4 }], 10).denominator,
    ).toBeNull();
  });
  it('denies an adjacent cohort that differs by one learner', () => {
    const prior = new Set([
      'l1',
      'l2',
      'l3',
      'l4',
      'l5',
      'l6',
      'l7',
      'l8',
      'l9',
      'l10',
      'l11',
    ]);
    const adjacent = new Set([...prior].filter((m) => m !== 'l11'));
    expect(differencingDenied([prior], adjacent, 10)).toBe(true);
    expect(differencingDenied([prior], prior, 10)).toBe(false);
  });
});
