/**
 * Tests for lib/api/student-portal/announcement-mapper.ts
 *
 * Locks the read-render field drift fix: the backend returns RAW Prisma
 * `announcements` rows (title/content, author joined as users.{first/last}),
 * which must be mapped to the subject/body/profiles shape the
 * StudentAnnouncements page renders.
 */

import { describe, it, expect } from 'vitest';
import {
  mapAnnouncementRow,
  type RawAnnouncementRow,
} from '@/lib/api/student-portal/announcement-mapper';

const base: RawAnnouncementRow = {
  id: 'a1',
  title: 'Term starts Monday',
  content: 'Please arrive by 7:30am.',
  created_at: '2026-01-01T08:00:00Z',
};

describe('mapAnnouncementRow', () => {
  it('maps title->subject and content->body (the real DB columns)', () => {
    const result = mapAnnouncementRow(base);
    expect(result.subject).toBe('Term starts Monday');
    expect(result.body).toBe('Please arrive by 7:30am.');
  });

  it('joins users.{first_name,last_name} into profiles.full_name', () => {
    const result = mapAnnouncementRow({
      ...base,
      users: { first_name: 'Grace', last_name: 'Mwangi' },
    });
    expect(result.profiles).toEqual({ full_name: 'Grace Mwangi' });
  });

  it('uses only the present name part when one is null', () => {
    expect(
      mapAnnouncementRow({ ...base, users: { first_name: 'Grace', last_name: null } })
        .profiles?.full_name,
    ).toBe('Grace');
    expect(
      mapAnnouncementRow({ ...base, users: { first_name: null, last_name: 'Mwangi' } })
        .profiles?.full_name,
    ).toBe('Mwangi');
  });

  it('returns profiles=null when the author join is absent or both names null', () => {
    expect(mapAnnouncementRow(base).profiles).toBeNull();
    expect(
      mapAnnouncementRow({ ...base, users: { first_name: null, last_name: null } }).profiles,
    ).toBeNull();
  });

  it('passes priority and created_at through and defaults type to "announcement"', () => {
    const result = mapAnnouncementRow({ ...base, priority: 'urgent', publish_at: '2026-02-02T00:00:00Z' });
    expect(result.priority).toBe('urgent');
    expect(result.created_at).toBe('2026-01-01T08:00:00Z');
    expect(result.sent_at).toBe('2026-02-02T00:00:00Z');
    expect(result.type).toBe('announcement');
  });

  it('preserves an explicit type when supplied', () => {
    expect(mapAnnouncementRow({ ...base, type: 'alert' }).type).toBe('alert');
  });

  it('does not leak the raw title/content column names onward', () => {
    const result: Record<string, unknown> = { ...mapAnnouncementRow(base) };
    expect(result.title).toBeUndefined();
    expect(result.content).toBeUndefined();
    expect(result.users).toBeUndefined();
  });
});
