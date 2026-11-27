import {
  audienceMatches,
  communityLinkMissing,
  destinationShape,
  dispatchVerdict,
  findForbiddenKeys,
  inQuietHours,
  postingVisibility,
} from './graph-alumni-jobs-community-policy-helper';

describe('alumni jobs and community policy coverage gaps', () => {
  it('finds forbidden keys only on object bodies', () => {
    expect(findForbiddenKeys(null, ['recipient_ids'])).toEqual([]);
    expect(findForbiddenKeys('text', ['recipient_ids'])).toEqual([]);
    expect(
      findForbiddenKeys({ recipient_ids: [1], other: 1 }, [
        'recipient_ids',
        'contact_alumni',
      ]),
    ).toEqual(['recipient_ids']);
  });

  it('matches an audience by programme when the graduation year does not match', () => {
    const rule = { graduation_years: [2020], programme_ids: ['p1'] } as never;
    expect(
      audienceMatches(rule, {
        graduation_year: null,
        programme_ids: ['p1'],
      } as never),
    ).toBe(true);
    expect(
      audienceMatches(rule, {
        graduation_year: 2021,
        programme_ids: ['p2'],
      } as never),
    ).toBe(false);
  });

  it('hides a posting whose destination is not current', () => {
    const posting = {
      organization_id: 'o1',
      poster_verified: true,
      moderation_state: 'APPROVED',
      expires_at: new Date('2027-01-01T00:00:00Z'),
      destination_result: 'DEAD',
      audience: { graduation_years: [], programme_ids: [] },
    } as never;
    expect(
      postingVisibility(
        posting,
        {
          organization_id: 'o1',
          graduation_year: 2020,
          programme_ids: [],
        } as never,
        new Date('2026-06-01'),
      ),
    ).toEqual({
      visible: false,
      reason: 'destination_not_current',
    });
  });

  it('refuses an unparseable destination URL', () => {
    expect(destinationShape('not a url', null)).toEqual({
      ok: false,
      reason: 'malformed',
    });
  });

  it('treats equal start and end minutes as no quiet hours', () => {
    expect(
      inQuietHours(
        {
          timezone: 'Africa/Nairobi',
          start_minute: 60,
          end_minute: 60,
        } as never,
        new Date(),
      ),
    ).toBe(false);
  });

  it('refuses an emergency purpose that is not authorised even when not flagged urgent', () => {
    expect(
      dispatchVerdict(
        {
          urgent: false,
          purpose: 'EMERGENCY',
          emergency_authorized: false,
        } as never,
        new Date(),
      ),
    ).toEqual({ send: false, reason: 'urgent_without_emergency' });
  });

  it('flags a community link whose URL does not parse', () => {
    expect(
      communityLinkMissing({
        owner_principal_id: 'o',
        privacy_notice_ref: 'p',
        moderation_notice_ref: 'm',
        exit_path: 'e',
        url: 'not a url',
      } as never),
    ).toEqual(['url_not_https']);
  });
});
