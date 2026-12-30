import {
  ALUMNI_HANDOFF_NOTICE,
  ALUMNI_JOB_DISCLAIMER,
  canModerate,
  communityLinkMissing,
  communitySpaceAvailable,
  destinationShape,
  dispatchVerdict,
  findForbiddenKeys,
  FORBIDDEN_APPLICATION_KEYS,
  FORBIDDEN_CLAIM_KEYS,
  inQuietHours,
  periodStart,
  postingVisibility,
  type DispatchFacts,
  type PostingVisibilityFacts,
  type ViewerAudience,
} from './graph-alumni-jobs-community-policy-helper';
import {
  ALUMNI_JOBS_COMMUNITY_CAPABILITIES,
  denyAllCapabilities,
} from './capabilities/alumni-jobs-community.capabilities';

const NOW = new Date('2026-11-10T12:00:00Z');
const ORG = '00000000-0000-4000-8000-0000000000a1';

const viewer: ViewerAudience = {
  organization_id: ORG,
  graduation_year: 2018,
  programme_ids: [],
};
const posting = (
  over: Partial<PostingVisibilityFacts> = {},
): PostingVisibilityFacts => ({
  organization_id: ORG,
  poster_verified: true,
  moderation_state: 'APPROVED',
  expires_at: new Date('2026-12-01T00:00:00Z'),
  destination_result: 'VALID',
  audience: { graduation_years: [2018], programme_ids: [] },
  ...over,
});

const facts = (over: Partial<DispatchFacts> = {}): DispatchFacts => ({
  purpose: 'NEWSLETTER',
  channel: 'EMAIL',
  urgent: false,
  consent: {
    purpose: 'NEWSLETTER',
    channel: 'EMAIL',
    max_per_period: 1,
    period: 'MONTH',
    withdrawn_at: null,
  },
  sent_in_period: 0,
  content_approved: true,
  emergency_authorized: false,
  quiet_hours: {
    timezone: 'Africa/Nairobi',
    start_minute: 21 * 60,
    end_minute: 6 * 60,
  },
  cost_approval_current: false,
  provider_approved: true,
  ...over,
});

describe('graph-alumni-jobs-community policy', () => {
  it('graph-alumni-jobs-community policy BP-BLUEPRINT-0720-AC-001 Unverified or expired postings never surface and filters assert nothing', () => {
    expect(
      postingVisibility(posting({ poster_verified: false }), viewer, NOW),
    ).toEqual({ visible: false, reason: 'poster_unverified' });
    expect(
      postingVisibility(posting({ expires_at: NOW }), viewer, NOW),
    ).toEqual({ visible: false, reason: 'expired' });
    expect(
      postingVisibility(posting(), { ...viewer, graduation_year: 2019 }, NOW),
    ).toEqual({ visible: false, reason: 'wrong_audience' });
    expect(postingVisibility(posting(), viewer, NOW)).toEqual({
      visible: true,
    });
    expect(ALUMNI_JOB_DISCLAIMER).not.toMatch(/qualified|hired|safe/i);
  });

  it('graph-alumni-jobs-community policy BP-BLUEPRINT-0721-AC-001 Apply opens a reviewed external notice and collects nothing', () => {
    expect(ALUMNI_HANDOFF_NOTICE.text).toContain('You are leaving BrightPath');
    expect(ALUMNI_HANDOFF_NOTICE.text).toContain('does not collect your CV');
    expect(
      findForbiddenKeys(
        { cv: 'x', application_status: 'y' },
        FORBIDDEN_APPLICATION_KEYS,
      ),
    ).toEqual(['cv', 'application_status']);
  });

  it('graph-alumni-jobs-community policy BP-BLUEPRINT-0722-AC-001 Newsletter dispatch rejects stale or out-of-purpose messages', () => {
    const withdrawn = facts({
      consent: {
        purpose: 'NEWSLETTER',
        channel: 'EMAIL',
        max_per_period: 1,
        period: 'MONTH',
        withdrawn_at: NOW,
      },
    });
    expect(dispatchVerdict(withdrawn, NOW)).toEqual({
      send: false,
      reason: 'consent_withdrawn',
    });
    expect(dispatchVerdict(facts({ sent_in_period: 1 }), NOW)).toEqual({
      send: false,
      reason: 'frequency_cap',
    });
    expect(dispatchVerdict(facts({ content_approved: false }), NOW)).toEqual({
      send: false,
      reason: 'content_not_approved',
    });
    expect(dispatchVerdict(facts(), NOW)).toEqual({ send: true });
  });

  it('graph-alumni-jobs-community policy BP-BLUEPRINT-0723-AC-001 Reminder opt-in cannot be reused for fundraising or urgency', () => {
    const reminderOptIn = {
      purpose: 'EVENT_REMINDER' as const,
      channel: 'SMS' as const,
      max_per_period: 4,
      period: 'MONTH' as const,
      withdrawn_at: null,
    };
    expect(
      dispatchVerdict(
        facts({
          purpose: 'FUNDRAISING',
          channel: 'SMS',
          consent: reminderOptIn,
        }),
        NOW,
      ),
    ).toEqual({ send: false, reason: 'purpose_mismatch' });
    expect(
      dispatchVerdict(facts({ purpose: 'FUNDRAISING', urgent: true }), NOW),
    ).toEqual({ send: false, reason: 'urgent_without_emergency' });
    expect(
      dispatchVerdict(
        facts({
          purpose: 'EVENT_REMINDER',
          channel: 'SMS',
          consent: reminderOptIn,
        }),
        NOW,
      ),
    ).toEqual({ send: false, reason: 'cost_approval_missing' });
  });

  it('graph-alumni-jobs-community policy BP-BLUEPRINT-0724-AC-001 News area does not create an unmoderated forum or gallery', () => {
    expect(communitySpaceAvailable('forum', null, true)).toBe(false);
    const service = {
      service_ref: 'svc',
      moderated_service_accepted: true,
      media_grants_bound: false,
      moderation_staffed: true,
    };
    expect(communitySpaceAvailable('news', service, true)).toBe(true);
    expect(communitySpaceAvailable('gallery', service, true)).toBe(false);
    expect(
      communitySpaceAvailable(
        'forum',
        { ...service, moderation_staffed: false },
        true,
      ),
    ).toBe(false);
    expect(communitySpaceAvailable('forum', service, false)).toBe(false);
  });

  it('graph-alumni-jobs-community policy BP-BLUEPRINT-0725-AC-001 External community link needs owner, notice and exit', () => {
    expect(
      communityLinkMissing({
        url: 'https://chat.whatsapp.com/x',
        privacy_notice_ref: 'p',
        moderation_notice_ref: 'm',
        exit_path: 'leave',
      }),
    ).toEqual(['owner']);
    expect(
      communityLinkMissing({
        owner_principal_id: 'u',
        url: 'https://chat.whatsapp.com/x',
        privacy_notice_ref: 'p',
        moderation_notice_ref: 'm',
        exit_path: 'leave',
      }),
    ).toEqual([]);
  });
});

describe('feature 47 rows (pure policy)', () => {
  it('FR-001 a poster cannot moderate their own posting and unmoderated postings stay hidden', () => {
    expect(canModerate('u1', 'u1')).toBe(false);
    expect(canModerate('u1', 'u2')).toBe(true);
    expect(
      postingVisibility(posting({ moderation_state: 'PENDING' }), viewer, NOW)
        .visible,
    ).toBe(false);
    expect(
      postingVisibility(posting({ organization_id: 'other' }), viewer, NOW),
    ).toEqual({ visible: false, reason: 'wrong_scope' });
  });

  it('FR-002 no capability is granted by default and claim keys are recognised', () => {
    expect(ALUMNI_JOBS_COMMUNITY_CAPABILITIES).toContain('alumni.job.post');
    expect(denyAllCapabilities()).toBe(false);
    expect(
      findForbiddenKeys(
        { qualified: true, hiring_outcome: 'x' },
        FORBIDDEN_CLAIM_KEYS,
      ),
    ).toEqual(['qualified', 'hiring_outcome']);
  });

  it('FR-003 destinations must be https, credential-free and allowed by school policy', () => {
    const policy = {
      allow_hosts: ['jobs.example.org'],
      deny_hosts: ['bad.example.org'],
    };
    expect(destinationShape('http://jobs.example.org/a', policy)).toEqual({
      ok: false,
      reason: 'not_https',
    });
    expect(destinationShape('https://u:p@jobs.example.org/a', policy)).toEqual({
      ok: false,
      reason: 'credentials_in_url',
    });
    expect(destinationShape('https://jobs.example.org/a', null)).toEqual({
      ok: false,
      reason: 'policy_not_configured',
    });
    expect(destinationShape('https://bad.example.org/a', policy)).toEqual({
      ok: false,
      reason: 'host_denied',
    });
    expect(destinationShape('https://other.example.org/a', policy)).toEqual({
      ok: false,
      reason: 'host_not_allowed',
    });
    const ok = destinationShape(
      'https://apply.jobs.example.org/a#frag',
      policy,
    );
    expect(ok).toEqual({
      ok: true,
      value: {
        normalized_url: 'https://apply.jobs.example.org/a',
        scheme: 'https',
        host: 'apply.jobs.example.org',
      },
    });
  });

  it('FR-004 application payload keys are refused and the notice names every boundary', () => {
    expect(
      findForbiddenKeys({ resume: 'x' }, FORBIDDEN_APPLICATION_KEYS),
    ).toEqual(['resume']);
    expect(ALUMNI_HANDOFF_NOTICE.external_identity_boundary).toBeTruthy();
    expect(ALUMNI_HANDOFF_NOTICE.data_boundary).toBeTruthy();
    expect(ALUMNI_HANDOFF_NOTICE.employer_access_boundary).toBeTruthy();
  });

  it('FR-005 missing consent or out-of-purpose consent is never sent', () => {
    expect(dispatchVerdict(facts({ consent: null }), NOW)).toEqual({
      send: false,
      reason: 'consent_missing',
    });
    expect(periodStart('MONTH', NOW).toISOString()).toBe(
      '2026-11-01T00:00:00.000Z',
    );
    expect(periodStart('WEEK', NOW).toISOString()).toBe(
      '2026-11-09T00:00:00.000Z',
    );
    expect(periodStart('QUARTER', NOW).toISOString()).toBe(
      '2026-10-01T00:00:00.000Z',
    );
  });

  it('FR-006 a withdrawal before dispatch drops the stale message', () => {
    const withdrawn = facts({
      consent: {
        purpose: 'NEWSLETTER',
        channel: 'EMAIL',
        max_per_period: 5,
        period: 'MONTH',
        withdrawn_at: new Date('2026-11-10T11:00:00Z'),
      },
    });
    expect(dispatchVerdict(withdrawn, NOW)).toEqual({
      send: false,
      reason: 'consent_withdrawn',
    });
  });

  it('FR-007 quiet hours use the school zone and do not stop an authorized emergency', () => {
    const night = new Date('2026-11-10T20:00:00Z'); // 23:00 in Nairobi
    const policy = {
      timezone: 'Africa/Nairobi',
      start_minute: 21 * 60,
      end_minute: 6 * 60,
    };
    expect(inQuietHours(policy, night)).toBe(true);
    expect(inQuietHours(policy, NOW)).toBe(false);
    expect(dispatchVerdict(facts({ quiet_hours: policy }), night)).toEqual({
      send: false,
      reason: 'quiet_hours',
    });
    expect(dispatchVerdict(facts({ quiet_hours: null }), NOW)).toEqual({
      send: false,
      reason: 'quiet_hours_not_configured',
    });
    const emergency = facts({
      purpose: 'EMERGENCY',
      urgent: true,
      emergency_authorized: true,
      consent: {
        purpose: 'EMERGENCY',
        channel: 'EMAIL',
        max_per_period: 5,
        period: 'MONTH',
        withdrawn_at: null,
      },
    });
    expect(dispatchVerdict(emergency, night)).toEqual({ send: true });
    expect(
      dispatchVerdict({ ...emergency, emergency_authorized: false }, night),
    ).toEqual({ send: false, reason: 'urgent_without_emergency' });
    expect(dispatchVerdict(facts({ provider_approved: false }), NOW)).toEqual({
      send: false,
      reason: 'provider_not_approved',
    });
  });

  it('FR-008 a label alone never makes a space available', () => {
    expect(
      communitySpaceAvailable(
        'news',
        {
          service_ref: '',
          moderated_service_accepted: false,
          media_grants_bound: true,
          moderation_staffed: true,
        },
        true,
      ),
    ).toBe(false);
  });

  it('FR-009 every missing element is reported and non-https links are refused', () => {
    expect(communityLinkMissing({ url: 'http://x.example' })).toEqual([
      'owner',
      'privacy_notice',
      'moderation_notice',
      'exit_path',
      'url_not_https',
    ]);
    expect(
      communityLinkMissing({
        owner_principal_id: 'u',
        url: 'https://x',
        privacy_notice_ref: ' ',
        moderation_notice_ref: 'm',
        exit_path: 'e',
      }),
    ).toEqual(['privacy_notice']);
  });
});
