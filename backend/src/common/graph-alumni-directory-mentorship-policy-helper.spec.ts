import {
  activeGrantedFields,
  applyDisclosurePolicy,
  boundaryAllowsField,
  cachedProjectionUsable,
  canonicalFilterKey,
  differencingBudgetAllows,
  evaluateMentorshipReview,
  evaluateStoryPublication,
  explainableFactors,
  FieldGrant,
  matchesDirectoryFilters,
  measureCollectable,
  projectPublishedFields,
  relationshipMayBeCreated,
  reportMeasure,
  storyDisclosable,
  withdrawalPropagationLagMs,
  type BoundaryKind,
  type DirectoryValues,
} from './graph-alumni-directory-mentorship-policy-helper';

const AT = new Date('2026-11-10T12:00:00Z');
const PAST = new Date('2026-01-01T00:00:00Z');

function grant(
  field: FieldGrant['field'],
  extra: Partial<FieldGrant> = {},
): FieldGrant {
  return {
    field,
    audience: 'STAFF',
    purpose: 'DIRECTORY',
    windowStart: PAST,
    windowEnd: null,
    revokedAt: null,
    ...extra,
  };
}

const A: DirectoryValues = {
  NAME: 'Ama Mensah',
  GRADUATION_YEAR: '2015',
  PROGRAMME: 'Science',
  EMPLOYER: 'Acme',
  LOCATION_COUNTRY: 'GH',
  INDUSTRY: 'Energy',
};

describe('graph-alumni-directory-mentorship policy', () => {
  it('BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant', () => {
    const grants = [
      grant('NAME'),
      grant('GRADUATION_YEAR'),
      grant('PROGRAMME'),
      grant('EMPLOYER', { revokedAt: PAST }),
      grant('LOCATION_COUNTRY', { revokedAt: PAST }),
    ];
    const granted = activeGrantedFields(grants, 'STAFF', 'DIRECTORY', AT);
    expect([...granted].sort()).toEqual([
      'GRADUATION_YEAR',
      'NAME',
      'PROGRAMME',
    ]);

    // location/employer search does not match A even though the values match.
    expect(
      matchesDirectoryFilters(A, granted, {
        EMPLOYER: ['Acme'],
        LOCATION_COUNTRY: ['GH'],
      }),
    ).toBe(false);
    // permitted filters match and project only published fields.
    expect(
      matchesDirectoryFilters(A, granted, {
        GRADUATION_YEAR: ['2015'],
        PROGRAMME: ['science'],
      }),
    ).toBe(true);
    expect(projectPublishedFields(A, granted)).toEqual({
      NAME: 'Ama Mensah',
      GRADUATION_YEAR: '2015',
      PROGRAMME: 'Science',
    });
    // an ungranted industry filter never matches, identically for every caller.
    expect(
      matchesDirectoryFilters(A, granted, {
        GRADUATION_YEAR: ['2015'],
        INDUSTRY: ['Energy'],
      }),
    ).toBe(false);
    // other purpose/audience grants publish nothing here.
    expect(
      activeGrantedFields(
        [grant('NAME', { purpose: 'MENTORSHIP' })],
        'STAFF',
        'DIRECTORY',
        AT,
      ).size,
    ).toBe(0);
    expect(projectPublishedFields(A, new Set())).toBeNull();
  });

  it('BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary', () => {
    const boundaries: BoundaryKind[] = [
      'LOOKUP',
      'SEARCH',
      'COUNT',
      'EXPORT',
      'CACHE',
      'QUEUED_COMMUNICATION',
    ];
    const live = {
      grants: [grant('EMPLOYER')],
      discoverySuspended: false,
      relationshipActive: true,
    };
    const withdrawn = {
      ...live,
      grants: [grant('EMPLOYER', { revokedAt: PAST })],
    };
    const audienceChanged = {
      ...live,
      grants: [grant('EMPLOYER', { audience: 'MENTORS' })],
    };
    const relationshipLost = { ...live, relationshipActive: false };
    const compromised = { ...live, discoverySuspended: true };
    for (const b of boundaries) {
      expect(
        boundaryAllowsField(b, live, 'EMPLOYER', 'STAFF', 'DIRECTORY', AT),
      ).toBe(true);
      for (const s of [
        withdrawn,
        audienceChanged,
        relationshipLost,
        compromised,
      ]) {
        expect(
          boundaryAllowsField(b, s, 'EMPLOYER', 'STAFF', 'DIRECTORY', AT),
        ).toBe(false);
      }
    }
    // a cache older than the withdrawal is unusable; otherwise bounded by 60 s.
    const restrictedAt = new Date(AT.getTime() - 5_000);
    expect(
      cachedProjectionUsable(new Date(AT.getTime() - 10_000), restrictedAt, AT),
    ).toBe(false);
    expect(
      cachedProjectionUsable(new Date(AT.getTime() - 1_000), restrictedAt, AT),
    ).toBe(true);
    expect(
      cachedProjectionUsable(new Date(AT.getTime() - 61_000), null, AT),
    ).toBe(false);
    expect(withdrawalPropagationLagMs(restrictedAt, AT)).toBe(5_000);
  });

  it('BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person', () => {
    const policy = { minCohort: 10, mode: 'DENY' as const };
    const noMatch = applyDisclosurePolicy(0, policy);
    const one = applyDisclosurePolicy(1, policy);
    const nMinus1 = applyDisclosurePolicy(9, policy);
    expect(one).toEqual(noMatch);
    expect(nMinus1).toEqual(noMatch);
    expect(applyDisclosurePolicy(10, policy)).toEqual({
      disclosed: true,
      count: 10,
    });
    // a weaker configured value is raised to the LB-08 floor; no policy denies.
    expect(applyDisclosurePolicy(5, { minCohort: 2, mode: 'DENY' })).toEqual(
      noMatch,
    );
    expect(applyDisclosurePolicy(500, null)).toEqual(noMatch);
    // differencing budget: repeat combos stay allowed, a new one past budget denies.
    expect(differencingBudgetAllows(50, false)).toBe(true);
    expect(differencingBudgetAllows(49, true)).toBe(true);
    expect(differencingBudgetAllows(50, true)).toBe(false);
    expect(
      canonicalFilterKey('DIRECTORY', {
        PROGRAMME: ['B', 'a'],
        GRADUATION_YEAR: ['2015'],
      }),
    ).toBe(
      canonicalFilterKey('DIRECTORY', {
        GRADUATION_YEAR: ['2015'],
        PROGRAMME: ['a', 'b'],
      }),
    );
  });

  it('BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review', () => {
    const base = {
      reviewerId: 'rev',
      mentorUserId: 'mentor',
      menteeUserId: 'mentee',
      conflict: 'CLEAR' as const,
      suitability: 'SUITABLE' as const,
      disclosure: 'COMPLETE' as const,
      consent: 'CONFIRMED' as const,
      requested: 'APPROVED' as const,
    };
    expect(evaluateMentorshipReview(base)).toEqual({
      ok: true,
      decision: 'APPROVED',
    });
    expect(evaluateMentorshipReview({ ...base, conflict: 'FLAGGED' })).toEqual({
      ok: false,
      reason: 'SAFEGUARDING_BLOCK',
    });
    expect(evaluateMentorshipReview({ ...base, reviewerId: 'mentor' })).toEqual(
      {
        ok: false,
        reason: 'SELF_REVIEW',
      },
    );
    expect(
      evaluateMentorshipReview({
        ...base,
        conflict: 'FLAGGED',
        requested: 'REJECTED',
      }),
    ).toEqual({
      ok: true,
      decision: 'REJECTED',
    });
    // the algorithmic proposal alone cannot create a relationship.
    expect(relationshipMayBeCreated(null)).toBe(false);
    expect(
      relationshipMayBeCreated({ decision: 'REJECTED', reviewerId: 'rev' }),
    ).toBe(false);
    expect(
      relationshipMayBeCreated({ decision: 'APPROVED', reviewerId: 'rev' }),
    ).toBe(true);
    const factors = explainableFactors(
      { programme: 'Science', industry: 'Energy', availability: 'monthly' },
      { programme: 'science', industry: 'Law' },
    );
    expect(factors).toEqual({
      programme: 'MATCH',
      industry: 'NO_MATCH',
      availability: 'STATED',
    });
    expect(Object.keys(factors)).not.toContain('score');
  });

  it('BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory', () => {
    expect(measureCollectable(null, 'MEETING', AT)).toBe(false);
    expect(reportMeasure('MEETING', null, 3, 4, AT)).toEqual({
      kind: 'MEETING',
      status: 'NOT_COLLECTED',
    });
    const inv = {
      measureKinds: ['MEETING', 'CONNECTION'] as const,
      approvedAt: PAST,
      effectiveFrom: PAST,
      effectiveTo: null,
      killSwitch: false,
    };
    expect(
      measureCollectable({ ...inv, approvedAt: null }, 'MEETING', AT),
    ).toBe(false);
    expect(
      measureCollectable({ ...inv, killSwitch: true }, 'MEETING', AT),
    ).toBe(false);
    expect(measureCollectable(inv, 'FEEDBACK', AT)).toBe(false);
    expect(reportMeasure('MEETING', inv, 3, 4, AT)).toEqual({
      kind: 'MEETING',
      status: 'COLLECTED',
      observed: 3,
      denominator: 4,
      missing: 1,
      completeness: 0.75,
    });
    // missing observations never become success.
    expect(reportMeasure('CONNECTION', inv, 0, 0, AT)).toMatchObject({
      completeness: 0,
      observed: 0,
    });
  });

  it('BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story', () => {
    const expires = new Date('2027-01-01T00:00:00Z');
    const base = {
      claimVerified: false,
      subjectAuthority: false,
      approvedFields: ['NAME', 'HEADLINE'],
      requestedFields: ['NAME', 'HEADLINE'],
      audience: 'PUBLIC',
      expiresAt: expires,
      withdrawn: false,
      mentorshipConsent: true,
    };
    expect(evaluateStoryPublication(base, AT)).toEqual({
      ok: false,
      reason: 'CLAIM_NOT_VERIFIED',
    });
    expect(
      evaluateStoryPublication({ ...base, claimVerified: true }, AT),
    ).toEqual({
      ok: false,
      reason: 'SUBJECT_AUTHORITY_MISSING',
    });
    const verified = { ...base, claimVerified: true, subjectAuthority: true };
    expect(evaluateStoryPublication(verified, AT)).toEqual({ ok: true });
    expect(
      evaluateStoryPublication(
        { ...verified, requestedFields: ['NAME', 'PHOTO'] },
        AT,
      ),
    ).toEqual({
      ok: false,
      reason: 'FIELDS_NOT_APPROVED',
    });
    expect(
      evaluateStoryPublication({ ...verified, expiresAt: null }, AT),
    ).toEqual({
      ok: false,
      reason: 'AUDIENCE_OR_EXPIRY_MISSING',
    });
    expect(
      evaluateStoryPublication({ ...verified, withdrawn: true }, AT),
    ).toEqual({
      ok: false,
      reason: 'WITHDRAWN',
    });
    expect(
      storyDisclosable({ expiresAt: expires, withdrawnAt: null }, AT),
    ).toBe(true);
    expect(storyDisclosable({ expiresAt: expires, withdrawnAt: AT }, AT)).toBe(
      false,
    );
    expect(storyDisclosable({ expiresAt: PAST, withdrawnAt: null }, AT)).toBe(
      false,
    );
  });
});
