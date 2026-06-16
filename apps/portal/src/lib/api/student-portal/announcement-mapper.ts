/**
 * Student-portal announcement row mapper.
 *
 * The backend returns RAW Prisma `announcements` rows whose real columns are
 * `title` / `content` (schema.prisma) with the author joined as
 * `users: { first_name, last_name }` — NOT `subject` / `body` / `profiles`.
 * The live /student/announcements page renders `subject`, `body` and
 * `profiles.full_name`, so the wire columns must be mapped to that shape —
 * otherwise every card and the detail dialog render a blank heading + body
 * (silent dead data). Extracted to a sibling so communication.ts stays under
 * the 300-line portal limit and the mapping is unit-testable.
 */

/** Raw `announcements` row as returned by GET /communication/announcements. */
export interface RawAnnouncementRow {
  id: string;
  title: string;
  content: string;
  type?: string;
  priority?: string;
  created_at: string;
  publish_at?: string;
  users?: { first_name: string | null; last_name: string | null } | null;
}

/** Shape consumed by the StudentAnnouncements page. */
export interface StudentAnnouncement {
  id: string;
  subject: string;
  body: string;
  type: string;
  priority?: string;
  created_at: string;
  sent_at?: string;
  profiles?: { full_name: string } | null;
}

export function mapAnnouncementRow(row: RawAnnouncementRow): StudentAnnouncement {
  const fullName = [row.users?.first_name, row.users?.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  return {
    id: row.id,
    subject: row.title,
    body: row.content,
    type: row.type ?? 'announcement',
    priority: row.priority,
    created_at: row.created_at,
    sent_at: row.publish_at,
    profiles: fullName ? { full_name: fullName } : null,
  };
}
