import { describe, expect, it } from 'vitest';
import { isAnnouncementActive } from './announcement-status';

const NOW = new Date('2026-06-10T12:00:00.000Z');

describe('isAnnouncementActive', () => {
  it('is never active while unpublished, whatever its window says', () => {
    expect(isAnnouncementActive({ is_published: false }, NOW)).toBe(false);
    expect(
      isAnnouncementActive({ is_published: false, publish_at: null, expires_at: null }, NOW),
    ).toBe(false);
  });

  it('is active when published with no window, or inside its publish/expiry window', () => {
    expect(isAnnouncementActive({ is_published: true }, NOW)).toBe(true);
    expect(
      isAnnouncementActive(
        {
          is_published: true,
          publish_at: '2026-06-10T00:00:00.000Z',
          expires_at: '2026-06-11T00:00:00.000Z',
        },
        NOW,
      ),
    ).toBe(true);
  });

  it('is inactive before publish_at and at or after expires_at', () => {
    expect(
      isAnnouncementActive({ is_published: true, publish_at: '2026-06-11T00:00:00.000Z' }, NOW),
    ).toBe(false);
    expect(
      isAnnouncementActive({ is_published: true, expires_at: '2026-06-10T12:00:00.000Z' }, NOW),
    ).toBe(false);
  });
});
