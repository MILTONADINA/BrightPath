// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  LMS_FORUM_CAPABILITY,
  LMS_FORUM_CAPABILITY_GRANTS,
  type LmsForumCapabilityGrants,
} from './capabilities/lms-forum.capabilities';
import {
  FORUM_COUNTER_BOUND,
  IGNORED_CLIENT_AUDIENCE_KEYS,
  anchorSchoolMatches,
  audienceRelationshipVersion,
  clampForumCounter,
  decideEndorsementState,
  decideForumCapability,
  decideSafeguardingReveal,
  decideTopicAccess,
  evaluateForumAnchor,
  forumCapabilityFlags,
  forumContributionGate,
  forumRecordVisibility,
  holdsForumDraftRead,
  isContributionVisible,
  stripClientAudienceClaims,
} from './graph-lms-forum-model-policy-helper';

const S = '22222222-2222-4222-8222-222222222222';
const OTHER_S = '33333333-3333-4333-8333-333333333333';
const CLASS_7A = '44444444-4444-4444-8444-444444444444';
const OFFERING = '55555555-5555-4555-8555-555555555555';

function grantsFor(...caps: string[]): LmsForumCapabilityGrants {
  const out: Record<string, readonly string[]> = {
    ...LMS_FORUM_CAPABILITY_GRANTS,
  };
  for (const cap of caps) out[cap] = ['teacher'];
  return out as LmsForumCapabilityGrants;
}

const forum = {
  organization_id: S,
  class_id: CLASS_7A,
  course_offering_id: null,
};

describe('graph-lms-forum-model policy helper', () => {
  it('BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication', () => {
    // Exactly one anchor: a single class is the only enabled anchor.
    expect(evaluateForumAnchor({ class_id: CLASS_7A })).toEqual({
      ok: true,
      value: { kind: 'class', id: CLASS_7A },
    });
    expect(evaluateForumAnchor({})).toEqual({
      ok: false,
      refusal: 'ANCHOR_MISSING',
    });
    expect(
      evaluateForumAnchor({ class_id: '', course_offering_id: null }),
    ).toEqual({
      ok: false,
      refusal: 'ANCHOR_MISSING',
    });
    expect(
      evaluateForumAnchor({ class_id: CLASS_7A, course_offering_id: OFFERING }),
    ).toEqual({
      ok: false,
      refusal: 'ANCHOR_AMBIGUOUS',
    });
    expect(evaluateForumAnchor({ course_offering_id: OFFERING })).toEqual({
      ok: false,
      refusal: 'ANCHOR_NOT_ENABLED',
    });
    // A cross-school or school-less anchor never yields access.
    expect(anchorSchoolMatches(S, [S], false)).toBe(true);
    expect(anchorSchoolMatches(OTHER_S, [S], false)).toBe(false);
    expect(anchorSchoolMatches(null, [S], true)).toBe(false);

    // A freshly created draft is undiscoverable to a participant.
    const participant = { isAuthor: false, holdsDraftRead: false };
    for (const state of ['draft', 'reviewed']) {
      expect(
        forumRecordVisibility({ lifecycle_state: state, ...participant }),
      ).toEqual({
        ok: false,
        refusal: 'NOT_FOUND',
      });
      expect(
        forumContributionGate({ lifecycle_state: state, ...participant }),
      ).toEqual({
        ok: false,
        refusal: 'NOT_FOUND',
      });
      expect(
        forumRecordVisibility({
          lifecycle_state: state,
          isAuthor: true,
          holdsDraftRead: false,
        }).ok,
      ).toBe(true);
      expect(
        forumRecordVisibility({
          lifecycle_state: state,
          isAuthor: false,
          holdsDraftRead: true,
        }).ok,
      ).toBe(true);
    }
    // Only an active forum is open; withdrawn forums refuse without content.
    expect(
      forumContributionGate({ lifecycle_state: 'active', ...participant }),
    ).toEqual({ ok: true, value: true });
    for (const state of ['suspended', 'closed', 'superseded']) {
      expect(
        forumContributionGate({ lifecycle_state: state, ...participant }),
      ).toEqual({
        ok: false,
        refusal: 'FORUM_NOT_ACTIVE',
      });
    }
    // An unknown state is denied by default, even to the author.
    expect(
      forumRecordVisibility({
        lifecycle_state: 'live',
        isAuthor: true,
        holdsDraftRead: true,
      }).ok,
    ).toBe(false);

    // Activation without the publication capability is denied; default grants are empty.
    expect(
      decideForumCapability(
        LMS_FORUM_CAPABILITY_GRANTS,
        LMS_FORUM_CAPABILITY.PUBLISH,
        ['teacher'],
      ),
    ).toEqual({
      ok: false,
      refusal: 'CAPABILITY_REQUIRED',
      capability: LMS_FORUM_CAPABILITY.PUBLISH,
    });
    expect(
      forumCapabilityFlags(LMS_FORUM_CAPABILITY_GRANTS, ['teacher']),
    ).toEqual({
      can_review: false,
      can_publish: false,
      can_manage: false,
    });
    expect(holdsForumDraftRead(LMS_FORUM_CAPABILITY_GRANTS, ['teacher'])).toBe(
      false,
    );
    // Review does not imply publish.
    const reviewOnly = grantsFor(LMS_FORUM_CAPABILITY.REVIEW);
    expect(holdsForumDraftRead(reviewOnly, ['teacher'])).toBe(true);
    expect(forumCapabilityFlags(reviewOnly, ['teacher'])).toEqual({
      can_review: true,
      can_publish: false,
      can_manage: false,
    });
  });

  it('BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access', () => {
    // Audience derives from the server-observed relationship, never the claim.
    const server = audienceRelationshipVersion({
      effectiveRoles: ['teacher'],
      forum,
    });
    expect(server).toMatch(/^rel-sha256:[0-9a-f]{64}$/);
    expect(
      audienceRelationshipVersion({ effectiveRoles: ['teacher'], forum }),
    ).toBe(server);
    expect(
      audienceRelationshipVersion({
        effectiveRoles: ['teacher'],
        forum: { ...forum, class_id: 'other' },
      }),
    ).not.toBe(server);

    const spoofed = stripClientAudienceClaims({
      title: 'Hello',
      audience: 'class-7b',
      author_id: 'someone-else',
      view_count: 9_999_999,
      audience_relationship_version: 'rel-sha256:forged',
    });
    expect(spoofed).toEqual({ title: 'Hello' });
    for (const key of ['audience', 'author_id', 'view_count', 'reply_count']) {
      expect(IGNORED_CLIENT_AUDIENCE_KEYS).toContain(key);
    }

    // A non-member with a huge view count and a claimed audience is still denied.
    const open = forumContributionGate({
      lifecycle_state: 'active',
      isAuthor: false,
      holdsDraftRead: false,
    });
    const outsider = {
      schoolCovered: false,
      forumGate: open,
      moderation_state: 'visible',
      view_count: 5_000_000,
      claimed_audience: 'class-7a',
    };
    expect(decideTopicAccess(outsider)).toEqual({
      ok: false,
      refusal: 'NOT_FOUND',
    });
    // A member is admitted only while the topic is explicitly visible.
    expect(
      decideTopicAccess({
        schoolCovered: true,
        forumGate: open,
        moderation_state: 'visible',
      }).ok,
    ).toBe(true);
    for (const state of ['quarantined', 'hidden', null, undefined, 'VISIBLE']) {
      expect(isContributionVisible(state)).toBe(false);
      expect(
        decideTopicAccess({
          schoolCovered: true,
          forumGate: open,
          moderation_state: state,
        }).ok,
      ).toBe(false);
    }
    // A draft forum stays not-found even for a covered member.
    const draft = forumContributionGate({
      lifecycle_state: 'draft',
      isAuthor: false,
      holdsDraftRead: false,
    });
    expect(
      decideTopicAccess({
        schoolCovered: true,
        forumGate: draft,
        moderation_state: 'visible',
      }).ok,
    ).toBe(false);

    // Counters are bounded telemetry.
    expect(clampForumCounter(FORUM_COUNTER_BOUND + 50)).toBe(
      FORUM_COUNTER_BOUND,
    );
    expect(clampForumCounter(-3)).toBe(0);
    expect(clampForumCounter(Number.NaN)).toBe(0);
    expect(clampForumCounter('12')).toBe(0);
    expect(clampForumCounter(7.9)).toBe(7);

    // Pin and lock are distinct scoped capabilities.
    const pinOnly = grantsFor(LMS_FORUM_CAPABILITY.TOPIC_PIN);
    expect(
      decideForumCapability(pinOnly, LMS_FORUM_CAPABILITY.TOPIC_PIN, [
        'teacher',
      ]).ok,
    ).toBe(true);
    expect(
      decideForumCapability(pinOnly, LMS_FORUM_CAPABILITY.TOPIC_LOCK, [
        'teacher',
      ]).ok,
    ).toBe(false);
    expect(
      decideForumCapability(pinOnly, LMS_FORUM_CAPABILITY.TOPIC_PIN, [
        'student',
      ]).ok,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report', () => {
    // A teacher title alone holds neither capability.
    expect(
      decideForumCapability(
        LMS_FORUM_CAPABILITY_GRANTS,
        LMS_FORUM_CAPABILITY.REPLY_ENDORSE,
        ['teacher'],
      ),
    ).toEqual({
      ok: false,
      refusal: 'CAPABILITY_REQUIRED',
      capability: LMS_FORUM_CAPABILITY.REPLY_ENDORSE,
    });
    expect(
      decideSafeguardingReveal(LMS_FORUM_CAPABILITY_GRANTS, ['teacher']),
    ).toEqual({
      ok: false,
      refusal: 'CAPABILITY_REQUIRED',
      capability: LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
    });
    // Endorse does not confer safeguarding read, and vice versa.
    const endorseOnly = grantsFor(LMS_FORUM_CAPABILITY.REPLY_ENDORSE);
    expect(
      decideForumCapability(endorseOnly, LMS_FORUM_CAPABILITY.REPLY_ENDORSE, [
        'teacher',
      ]).ok,
    ).toBe(true);
    expect(decideSafeguardingReveal(endorseOnly, ['teacher'])).toEqual({
      ok: false,
      refusal: 'CAPABILITY_REQUIRED',
      capability: LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
    });
    const safeguardingOnly = grantsFor(LMS_FORUM_CAPABILITY.SAFEGUARDING_READ);
    expect(
      decideForumCapability(
        safeguardingOnly,
        LMS_FORUM_CAPABILITY.REPLY_ENDORSE,
        ['teacher'],
      ).ok,
    ).toBe(false);
    // With the distinct capability the reveal is still disabled (LB-07/LB-08).
    expect(decideSafeguardingReveal(safeguardingOnly, ['teacher'])).toEqual({
      ok: false,
      refusal: 'SAFEGUARDING_REVEAL_DISABLED',
      capability: LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
    });

    // Endorsement binds the exact reply version.
    expect(
      decideEndorsementState({
        transition: 'endorse',
        endorsement_state: 'none',
        current_version: 2,
        endorsed_version: null,
        requested_reply_version: 2,
      }),
    ).toEqual({ ok: true, value: { from: 'none', to: 'endorsed' } });
    expect(
      decideEndorsementState({
        transition: 'endorse',
        endorsement_state: 'none',
        current_version: 2,
        endorsed_version: null,
        requested_reply_version: 1,
      }),
    ).toEqual({ ok: false, refusal: 'ENDORSEMENT_STATE_INVALID' });
    expect(
      decideEndorsementState({
        transition: 'endorse',
        endorsement_state: 'endorsed',
        current_version: 2,
        endorsed_version: 2,
        requested_reply_version: 2,
      }).ok,
    ).toBe(false);
    expect(
      decideEndorsementState({
        transition: 'revoke_endorsement',
        endorsement_state: 'endorsed',
        current_version: 3,
        endorsed_version: 2,
        requested_reply_version: 2,
      }),
    ).toEqual({ ok: true, value: { from: 'endorsed', to: 'none' } });
    expect(
      decideEndorsementState({
        transition: 'revoke_endorsement',
        endorsement_state: 'endorsed',
        current_version: 3,
        endorsed_version: 2,
        requested_reply_version: 3,
      }).ok,
    ).toBe(false);
  });
});
