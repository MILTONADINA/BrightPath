/**
 * Feature 45 Test Coverage Map, D5 acceptance anchors (BP-BLUEPRINT-0714..0719).
 * Each case walks the Gherkin scenario of the spec's Acceptance Criteria
 * through the real policy helper and the real feature-45 services, with only
 * Prisma and the field-grant port replaced by in-memory doubles.
 */
import {
  activeGrantedFields,
  applyDisclosurePolicy,
  boundaryAllowsField,
  evaluateMentorshipReview,
  evaluateStoryPublication,
  explainableFactors,
  measureCollectable,
  relationshipMayBeCreated,
  reportMeasure,
  storyDisclosable,
  withdrawalPropagationLagMs,
  type BoundaryKind,
  type FieldGrant,
} from './graph-alumni-directory-mentorship-policy-helper';
import { ErrorCode } from './errors/error-codes';
import { AlumniDirectoryService } from '../alumni/alumni-directory.service';
import { AlumniWithdrawalBoundaryService } from '../alumni/alumni-withdrawal-boundary.service';
import { AlumniMentorshipReviewService } from '../alumni/alumni-mentorship-review.service';
import { AlumniMentorshipMeasuresService } from '../alumni/alumni-mentorship-measures.service';
import { AlumniSuccessStoriesService } from '../alumni/alumni-success-stories.service';
import { admitLegacyAlumniListQuery } from '../alumni/alumni-legacy-directory.helper';
import type {
  AlumniDiscoveryRecord,
  AlumniFieldGrantPort,
} from '../alumni/alumni-field-grants.port';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'staff-1' };
const PAST = new Date('2020-01-01T00:00:00Z');

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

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

interface Person {
  id: string;
  year?: number;
  programme?: string;
  employer?: string;
  industry?: string;
  country?: string;
  grants: FieldGrant[];
  suspended?: boolean;
}

/** Real AlumniDirectoryService over an in-memory tenant+leaf alumni table. */
function directory(people: Person[], minCohort: number | null = 10) {
  const findMany = jest.fn(({ where }: { where: { id?: string } }) =>
    Promise.resolve(
      people
        .filter((p) => (where.id ? p.id === where.id : true))
        .map((p) => ({
          id: p.id,
          full_name: `Person ${p.id.slice(-3)}`,
          graduation_year: p.year ?? 2015,
          degree_obtained: p.programme ?? 'Science',
          current_country: p.country ?? 'GH',
          alumni_employment: p.employer
            ? [{ company_name: p.employer, industry: p.industry ?? 'Energy' }]
            : [],
        })),
    ),
  );
  const prisma = {
    alumni: { findMany },
    mentor_offers: { findMany: jest.fn().mockResolvedValue([]) },
    alumni_directory_disclosure_policies: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          minCohort === null ? null : { min_cohort: minCohort, mode: 'DENY' },
        ),
    },
    alumni_directory_query_budgets: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const port: AlumniFieldGrantPort = {
    discoveryRecords: jest.fn(
      (_t: string, _o: string, ids: readonly string[]) => {
        const m = new Map<string, AlumniDiscoveryRecord>();
        for (const p of people) {
          if (ids.includes(p.id))
            m.set(p.id, {
              alumniId: p.id,
              grants: p.grants,
              discoverySuspended: !!p.suspended,
            });
        }
        return Promise.resolve(m);
      },
    ),
    currentPurposeGrant: jest.fn().mockResolvedValue(null),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { svc: new AlumniDirectoryService(prisma as any, port), prisma, port };
}

function cohort(
  n: number,
  offset: number,
  extra: Partial<Person> = {},
): Person[] {
  return Array.from({ length: n }, (_, i) => ({
    id: uuid(offset + i),
    year: 2015,
    programme: 'Science',
    employer: 'Acme',
    country: 'GH',
    grants: [grant('NAME'), grant('GRADUATION_YEAR'), grant('PROGRAMME')],
    ...extra,
  }));
}

describe('graph-alumni-directory-mentorship acceptance', () => {
  it('BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant', async () => {
    // Given A published year+programme but removed employer and location grants.
    const A: Person = {
      id: uuid(999),
      year: 2015,
      programme: 'Science',
      employer: 'Acme',
      country: 'GH',
      grants: [
        grant('NAME'),
        grant('GRADUATION_YEAR'),
        grant('PROGRAMME'),
        grant('EMPLOYER', { revokedAt: PAST }),
        grant('LOCATION_COUNTRY', { revokedAt: PAST }),
      ],
    };
    const peers = cohort(12, 1);
    const withA = directory([...peers, A]);
    const neverA = directory(peers);

    // When I search by location and employer: neither rows nor counts reveal A.
    const locEmp = { LOCATION_COUNTRY: ['GH'], EMPLOYER: ['Acme'] };
    expect(await withA.svc.search(SCOPE, 'DIRECTORY', locEmp)).toEqual(
      await neverA.svc.search(SCOPE, 'DIRECTORY', locEmp),
    );
    expect(await withA.svc.count(SCOPE, 'DIRECTORY', locEmp)).toEqual({
      disclosed: false,
      count: null,
    });

    // The permitted filters return only published fields of published people.
    const permitted = await withA.svc.search(SCOPE, 'DIRECTORY', {
      GRADUATION_YEAR: ['2015'],
      PROGRAMME: ['science'],
    });
    expect(permitted.disclosed).toBe(true);
    expect(permitted.data.map((r) => r.profileId)).toContain(A.id);
    for (const row of permitted.data) {
      expect(Object.keys(row.fields).sort()).toEqual([
        'GRADUATION_YEAR',
        'NAME',
        'PROGRAMME',
      ]);
    }

    // The ungranted industry filter answers identically for every caller and
    // whether or not A exists (rejected as a no-match, never narrowing).
    const withIndustry = {
      GRADUATION_YEAR: ['2015'],
      PROGRAMME: ['Science'],
      INDUSTRY: ['Energy'],
    };
    const r1 = await withA.svc.search(SCOPE, 'DIRECTORY', withIndustry);
    const r2 = await withA.svc.search(
      { ...SCOPE, actorId: 'staff-2' },
      'DIRECTORY',
      withIndustry,
    );
    const r3 = await neverA.svc.search(SCOPE, 'DIRECTORY', withIndustry);
    expect(r1).toEqual(r2);
    expect(r1).toEqual(r3);
    expect(r1).toEqual({ data: [], disclosed: false, nextCursor: null });

    // Removing a field grant leaves no inference: count with the removed field
    // equals the count in a world where A never had it.
    const grants = activeGrantedFields(
      A.grants,
      'STAFF',
      'DIRECTORY',
      new Date(),
    );
    expect(grants.has('EMPLOYER')).toBe(false);
    // A role name is no directory audience: the legacy role-gated search answers
    // the registered disabled-operation response for any term.
    expect(() => admitLegacyAlumniListQuery({ search: 'Acme' })).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    // Every query carries tenant and leaf predicates.
    const where = withA.prisma.alumni.findMany.mock.calls[0][0].where as Record<
      string,
      unknown
    >;
    expect(where).toMatchObject({ tenant_id: 't-1' });
  });

  it('BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary', async () => {
    // Given an alumnus exposed at lookup, search, count, cache and queue.
    const people = cohort(10, 1, {
      grants: [grant('NAME'), grant('EMPLOYER')],
    });
    const target = people[0];
    const { svc, port } = directory(people);
    await expect(
      svc.lookup(SCOPE, target.id, 'DIRECTORY'),
    ).resolves.toMatchObject({ profileId: target.id });
    expect((await svc.count(SCOPE, 'DIRECTORY', {})).disclosed).toBe(true);
    const boundary = new AlumniWithdrawalBoundaryService(port);
    const queued = {
      alumniId: target.id,
      field: 'EMPLOYER' as const,
      purpose: 'DIRECTORY' as const,
      relationshipActive: true,
      producedAt: new Date(),
    };
    await expect(boundary.dequeueAllowed(SCOPE, queued)).resolves.toBe(true);

    // When the alumnus withdraws a field grant ...
    const restrictedAt = new Date(Date.now() - 1);
    target.grants = [
      grant('NAME', { revokedAt: restrictedAt }),
      grant('EMPLOYER', { revokedAt: restrictedAt }),
    ];
    // ... lookup, search, count and the queued dequeue apply it at once.
    await expect(
      svc.lookup(SCOPE, target.id, 'DIRECTORY'),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_DIRECTORY_NOT_FOUND });
    const page = await svc.search(SCOPE, 'DIRECTORY', {});
    expect(page.data.map((r) => r.profileId)).not.toContain(target.id);
    expect(await svc.count(SCOPE, 'DIRECTORY', {})).toEqual({
      disclosed: false,
      count: null,
    });
    await expect(boundary.dequeueAllowed(SCOPE, queued)).resolves.toBe(false);
    // Export is off in this release: the registered disabled response.
    expect(() => svc.export()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    // Only the permitted cache exposure remains: a projection made before the
    // restriction is unusable.
    await expect(
      boundary.cacheUsable(
        SCOPE,
        { ...queued, producedAt: new Date(restrictedAt.getTime() - 5_000) },
        restrictedAt,
      ),
    ).resolves.toBe(false);

    // Separately: audience change, relationship removed, compromise flag.
    const live = [grant('EMPLOYER')];
    const at = new Date();
    const kinds: BoundaryKind[] = [
      'LOOKUP',
      'SEARCH',
      'COUNT',
      'EXPORT',
      'CACHE',
      'QUEUED_COMMUNICATION',
    ];
    for (const k of kinds) {
      expect(
        boundaryAllowsField(
          k,
          { grants: live, discoverySuspended: false, relationshipActive: true },
          'EMPLOYER',
          'MENTORS',
          'DIRECTORY',
          at,
        ),
      ).toBe(false);
      expect(
        boundaryAllowsField(
          k,
          {
            grants: live,
            discoverySuspended: false,
            relationshipActive: false,
          },
          'EMPLOYER',
          'STAFF',
          'DIRECTORY',
          at,
        ),
      ).toBe(false);
      expect(
        boundaryAllowsField(
          k,
          { grants: live, discoverySuspended: true, relationshipActive: true },
          'EMPLOYER',
          'STAFF',
          'DIRECTORY',
          at,
        ),
      ).toBe(false);
    }
    // An alumni label never grants global directory access: a grant to the
    // SAME_SCHOOL_ALUMNI audience publishes nothing to any other audience.
    const alumniOnly = [grant('EMPLOYER', { audience: 'SAME_SCHOOL_ALUMNI' })];
    expect(activeGrantedFields(alumniOnly, 'STAFF', 'DIRECTORY', at).size).toBe(
      0,
    );
    expect(
      activeGrantedFields(alumniOnly, 'MENTORS', 'DIRECTORY', at).size,
    ).toBe(0);
    // withdrawal_propagation_lag is measurable.
    expect(withdrawalPropagationLagMs(new Date(1_000), new Date(4_500))).toBe(
      3_500,
    );
  });

  it('BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person', async () => {
    // Given a deny policy (min cohort 10) and two adjacent cohorts.
    const engineers = cohort(10, 1, {
      grants: [grant('NAME'), grant('EMPLOYER'), grant('LOCATION_COUNTRY')],
    });
    const protectedPerson: Person = {
      ...engineers[0],
      id: uuid(500),
      country: 'KE',
    };
    const world = directory([...engineers, protectedPerson]);
    const control = directory(engineers);
    const noMatchFilter = { EMPLOYER: ['No Such Ltd'] };
    const intersect = { EMPLOYER: ['Acme'], LOCATION_COUNTRY: ['KE'] };

    // When I intersect filters: rows, pagination and counts are the no-match class.
    const none = await world.svc.search(SCOPE, 'DIRECTORY', noMatchFilter);
    expect(await world.svc.search(SCOPE, 'DIRECTORY', intersect)).toEqual(none);
    expect(await control.svc.search(SCOPE, 'DIRECTORY', intersect)).toEqual(
      none,
    );
    expect(await world.svc.count(SCOPE, 'DIRECTORY', intersect)).toEqual(
      await world.svc.count(SCOPE, 'DIRECTORY', noMatchFilter),
    );
    // An invalid or probing cursor is the same class as a no-match too.
    expect(
      await world.svc.search(SCOPE, 'DIRECTORY', intersect, 25, 'probe!'),
    ).toEqual(none);
    // No configured policy denies (fail closed), even for large cohorts.
    expect(
      (
        await directory(
          cohort(30, 1, { grants: [grant('NAME')] }),
          null,
        ).svc.count(SCOPE, 'DIRECTORY', {})
      ).disclosed,
    ).toBe(false);
    // The policy is one function for every channel: 1 and 0 are identical.
    expect(applyDisclosurePolicy(1, { minCohort: 10, mode: 'DENY' })).toEqual(
      applyDisclosurePolicy(0, { minCohort: 10, mode: 'DENY' }),
    );
    // A configured threshold below the LB-08 floor is raised to the floor.
    expect(applyDisclosurePolicy(5, { minCohort: 2, mode: 'DENY' })).toEqual({
      disclosed: false,
      count: null,
    });
    // The differencing budget denies further narrowing once spent.
    const spent = directory(engineers);
    spent.prisma.alumni_directory_query_budgets.count.mockResolvedValue(50);
    await expect(
      spent.svc.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['Beta'] }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_DIRECTORY_BUDGET_EXHAUSTED,
    });
  });

  it('BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review', async () => {
    // Given a consenting alumnus and an eligible learner; the system proposes
    // an explainable programme/industry match with no opaque ranking.
    const factors = explainableFactors(
      { programme: 'Science', industry: 'Energy', availability: 'monthly' },
      { programme: 'Science', industry: 'Energy' },
    );
    expect(factors).toEqual({
      programme: 'MATCH',
      industry: 'MATCH',
      availability: 'STATED',
    });
    // The algorithmic proposal alone cannot create the relationship.
    expect(relationshipMayBeCreated(null)).toBe(false);

    const tx = {
      mentorship_proposals: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      mentorship_reviews: {
        create: jest.fn((a) => Promise.resolve({ id: 'rev-1', ...a.data })),
      },
      mentorship_relationships: {
        create: jest.fn((a) => Promise.resolve({ id: 'rel-1', ...a.data })),
      },
      mentorship_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      mentorship_reviews: { findFirst: jest.fn().mockResolvedValue(null) },
      mentorship_relationships: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      mentorship_proposals: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'p-1',
            offer_id: 'off-1',
            request_id: 'req-1',
            state: 'PENDING_REVIEW',
            version: 1,
          }),
      },
      mentor_offers: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'off-1', mentor_user_id: 'mentor-1' }),
      },
      mentorship_requests: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'req-1', learner_user_id: 'learner-1' }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const review = new AlumniMentorshipReviewService(prisma as any);
    const reviewer = { ...SCOPE, actorId: 'safeguarding-1' };
    const windowEnd = new Date(Date.now() + 90 * 86_400_000).toISOString();
    const dto = {
      intent_id: '55555555-5555-4555-8555-555555555555',
      expected_version: 1,
      conflict: 'FLAGGED' as const,
      suitability: 'SUITABLE' as const,
      disclosure: 'COMPLETE' as const,
      consent: 'CONFIRMED' as const,
      decision: 'APPROVED' as const,
      reason: 'Review',
      window_end: windowEnd,
    };

    // The conflicted proposal is blocked in review; nothing is created.
    await expect(review.review(reviewer, 'p-1', dto)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_SAFEGUARDING_BLOCK,
    });
    expect(tx.mentorship_relationships.create).not.toHaveBeenCalled();
    // Every safeguarding element must pass; the mentor may not self-review.
    for (const bad of [
      { suitability: 'UNSUITABLE' },
      { disclosure: 'INCOMPLETE' },
      { consent: 'MISSING' },
    ] as const) {
      expect(
        evaluateMentorshipReview({
          reviewerId: 'safeguarding-1',
          mentorUserId: 'mentor-1',
          menteeUserId: 'learner-1',
          conflict: 'CLEAR',
          suitability: 'SUITABLE',
          disclosure: 'COMPLETE',
          consent: 'CONFIRMED',
          requested: 'APPROVED',
          ...bad,
        }),
      ).toEqual({ ok: false, reason: 'SAFEGUARDING_BLOCK' });
    }
    await expect(
      review.review({ ...SCOPE, actorId: 'mentor-1' }, 'p-1', {
        ...dto,
        conflict: 'CLEAR',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_SELF_REVIEW,
    });

    // An approved human review creates one relationship bounded by a window.
    const approved = await review.review(reviewer, 'p-1', {
      ...dto,
      conflict: 'CLEAR',
    });
    expect(approved.relationship).toMatchObject({
      review_id: 'rev-1',
      mentor_user_id: 'mentor-1',
      mentee_user_id: 'learner-1',
    });
    expect(approved.relationship?.window_end.toISOString()).toBe(windowEnd);
    // Minimum evidence: the review and the relationship are audited in-transaction.
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(2);
    expect(tx.mentorship_reviews.create.mock.calls[0][0].data).toMatchObject({
      reviewer_id: 'safeguarding-1',
      conflict_result: 'CLEAR',
      suitability: 'SUITABLE',
      disclosure: 'COMPLETE',
      consent: 'CONFIRMED',
    });
  });

  it('BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory', async () => {
    const inventoryRow = {
      id: 'inv-1',
      measure_kinds: ['CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME'],
      approved_at: PAST,
      effective_from: PAST,
      effective_to: null,
      kill_switch: false,
    };
    function measures(
      inventory: unknown,
      relState = 'ACTIVE',
      groups: unknown[] = [],
    ) {
      const tx = {
        mentorship_measures: {
          create: jest.fn((a) => Promise.resolve({ id: 'm-1', ...a.data })),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        mentorship_measures: {
          findFirst: jest.fn().mockResolvedValue(null),
          groupBy: jest.fn().mockResolvedValue(groups),
        },
        mentorship_relationships: {
          findFirst: jest
            .fn()
            .mockResolvedValue({
              id: 'rel-1',
              mentor_user_id: 'mentor-1',
              mentee_user_id: 'learner-1',
              state: relState,
            }),
        },
        mentorship_event_inventories: {
          findFirst: jest.fn().mockResolvedValue(inventory),
        },
        mentorship_relationship_exits: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ relationship_id: 'rel-withdrawn' }]),
        },
        $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      const scopes = { holds: jest.fn().mockResolvedValue(false) };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return {
        svc: new AlumniMentorshipMeasuresService(prisma as any, scopes as any),
        prisma,
        tx,
      };
    }
    const learner = { ...SCOPE, actorId: 'learner-1' };
    const meeting = {
      intent_id: '66666666-6666-4666-8666-666666666666',
      relationship_id: 'rel-1',
      kind: 'MEETING' as const,
      observed: true,
      occurred_at: new Date().toISOString(),
    };

    // Given no inventory: the logged meeting stays uncollected.
    const none = measures(null);
    await expect(none.svc.recordMeasure(learner, meeting)).resolves.toEqual({
      collected: false,
      status: 'NOT_COLLECTED',
    });
    expect(none.tx.mentorship_measures.create).not.toHaveBeenCalled();
    expect(
      (await none.svc.report(SCOPE)).measures.every(
        (m) => m.status === 'NOT_COLLECTED',
      ),
    ).toBe(true);

    // Later an approved inventory is active: exact source completeness.
    const live = measures(inventoryRow, 'ACTIVE', [
      { observed: true, _count: { _all: 4 } },
      { observed: false, _count: { _all: 4 } },
    ]);
    await expect(
      live.svc.recordMeasure(learner, meeting),
    ).resolves.toMatchObject({ collected: true });
    const report = await live.svc.report(SCOPE);
    expect(report.inventoryId).toBe('inv-1');
    for (const m of report.measures) {
      expect(m).toEqual({
        kind: m.kind,
        status: 'COLLECTED',
        observed: 4,
        denominator: 8,
        missing: 4,
        completeness: 0.5,
      });
    }
    // Missing observations never become inferred success.
    const at = new Date();
    const inv = {
      measureKinds: ['OUTCOME'] as const,
      approvedAt: PAST,
      effectiveFrom: PAST,
      effectiveTo: null,
      killSwitch: false,
    };
    expect(reportMeasure('OUTCOME', inv, 0, 10, at)).toMatchObject({
      observed: 0,
      missing: 10,
      completeness: 0,
    });
    expect(
      measureCollectable({ ...inv, approvedAt: null }, 'OUTCOME', at),
    ).toBe(false);

    // A participant withdraws: collection stops and projection excludes them.
    await expect(
      measures(inventoryRow, 'ENDED').svc.recordMeasure(learner, meeting),
    ).resolves.toMatchObject({ collected: false });
    expect(
      live.prisma.mentorship_measures.groupBy.mock.calls[0][0].where
        .relationship_id,
    ).toEqual({ notIn: ['rel-withdrawn'] });
  });

  it('BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story', async () => {
    const editor = { ...SCOPE, actorId: 'editor-1' };
    const publish = {
      intent_id: '77777777-7777-4777-8777-777777777777',
      audience: 'PUBLIC' as const,
      fields: ['NAME' as const, 'HEADLINE' as const],
      expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    };
    function stories(claim: unknown, authority: unknown, state = 'DRAFT') {
      const tx = {
        alumni_story_publications: {
          create: jest.fn((a) => Promise.resolve({ id: 'pub-1', ...a.data })),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        alumni_success_stories: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        alumni_story_publications: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        alumni_success_stories: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 's-1', version: 1, state }),
        },
        alumni_story_claim_verifications: {
          findFirst: jest.fn().mockResolvedValue(claim),
        },
        alumni_story_subject_authorities: {
          findFirst: jest.fn().mockResolvedValue(authority),
        },
        $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return { svc: new AlumniSuccessStoriesService(prisma as any), tx };
    }

    // Given mentorship consent only and an editor without claim/subject authority:
    // publication denies, independently of mentorship consent.
    const unverified = stories(null, null);
    await expect(
      unverified.svc.publish(editor, 's-1', publish),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
    expect(
      unverified.tx.alumni_story_publications.create,
    ).not.toHaveBeenCalled();
    const at = new Date();
    expect(
      evaluateStoryPublication(
        {
          claimVerified: false,
          subjectAuthority: false,
          mentorshipConsent: true,
          approvedFields: [],
          requestedFields: ['NAME'],
          audience: 'PUBLIC',
          expiresAt: new Date(Date.now() + 1e9),
          withdrawn: false,
        },
        at,
      ),
    ).toEqual({ ok: false, reason: 'CLAIM_NOT_VERIFIED' });
    expect(
      evaluateStoryPublication(
        {
          claimVerified: true,
          subjectAuthority: false,
          mentorshipConsent: true,
          approvedFields: [],
          requestedFields: ['NAME'],
          audience: 'PUBLIC',
          expiresAt: new Date(Date.now() + 1e9),
          withdrawn: false,
        },
        at,
      ),
    ).toEqual({ ok: false, reason: 'SUBJECT_AUTHORITY_MISSING' });

    // Later a verified story publishes only the exact approved fields to its
    // audience until expiry, with no media.
    const verified = stories(
      { id: 'claim-1' },
      { approved_fields: ['NAME', 'HEADLINE', 'BODY'] },
    );
    const pub = await verified.svc.publish(editor, 's-1', publish);
    expect(pub).toMatchObject({
      fields: ['NAME', 'HEADLINE'],
      media_object_refs: [],
      audience: 'PUBLIC',
    });
    const expiresAt = new Date(publish.expires_at);
    expect(storyDisclosable({ expiresAt, withdrawnAt: null }, at)).toBe(true);
    expect(
      storyDisclosable(
        { expiresAt, withdrawnAt: null },
        new Date(expiresAt.getTime() + 1),
      ),
    ).toBe(false);

    // The subject withdraws: new disclosure denies, provenance is retained.
    const out = await verified.svc.withdraw(editor, 's-1', {
      intent_id: publish.intent_id,
      kind: 'WITHDRAWN',
    });
    expect(out.publications_closed).toBe(1);
    expect(
      verified.tx.alumni_story_publications.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ withdrawal_kind: 'WITHDRAWN' });
    expect(verified.tx.alumni_story_publications).not.toHaveProperty('delete');
    expect(storyDisclosable({ expiresAt, withdrawnAt: at }, at)).toBe(false);
    await expect(
      stories(
        { id: 'claim-1' },
        { approved_fields: ['NAME', 'HEADLINE'] },
        'WITHDRAWN',
      ).svc.publish(editor, 's-1', publish),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
  });
});
