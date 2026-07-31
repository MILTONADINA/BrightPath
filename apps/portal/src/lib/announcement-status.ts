export interface AnnouncementPublicationWindow {
  is_published?: boolean;
  publish_at?: string | null;
  expires_at?: string | null;
}

/** Whether an announcement is currently visible in its persisted window. */
export function isAnnouncementActive(
  announcement: AnnouncementPublicationWindow,
  now = new Date(),
): boolean {
  if (!announcement.is_published) return false;
  if (announcement.publish_at && new Date(announcement.publish_at) > now) return false;
  if (announcement.expires_at && new Date(announcement.expires_at) <= now) return false;
  return true;
}
