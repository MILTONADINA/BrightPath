/**
 * Query whitelist for GET /communication/announcements.
 *
 * `CommAnnouncementsQueryDto` (backend/src/communication/dto/comm-announcements.dto.ts)
 * extends `PaginationQueryDto` and declares exactly: `type`, `target_audience`
 * (snake_case, enum), `classId`, plus the inherited `page`/`limit`/`after`/
 * `before`/`sort`. The global ValidationPipe runs with `forbidNonWhitelisted`,
 * so any other key 400s the whole request.
 *
 * The portal used to send `targetAudience` (camelCase, comma-joined array) and
 * `isPublished` — neither exists on the DTO. Both were invisible while
 * undefined (axios drops undefined params), so the endpoint appeared to accept
 * filters it would reject the moment a caller supplied one (INV-CONTRACT-009).
 * Rejecting them here names the problem at the call site instead of surfacing a
 * server validation error to the user.
 */

export type AnnouncementAudienceFilter =
  | 'all'
  | 'students'
  | 'parents'
  | 'teachers'
  | 'staff'
  | 'class';

export interface AnnouncementQueryParams {
  type?: string;
  target_audience?: AnnouncementAudienceFilter;
  classId?: string;
  page?: number;
  limit?: number;
}

export const ANNOUNCEMENT_QUERY_KEYS = [
  'type',
  'target_audience',
  'classId',
  'page',
  'limit',
] as const;

const SUPPORTED = new Set<string>(ANNOUNCEMENT_QUERY_KEYS);

/**
 * Narrow caller params to the DTO whitelist, rejecting anything the endpoint
 * does not declare. Only keys with a defined value are sent.
 */
export function toAnnouncementQuery(
  params: AnnouncementQueryParams = {},
): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  const unsupported: string[] = [];

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (!SUPPORTED.has(key)) {
      unsupported.push(key);
      continue;
    }
    query[key] = value as string | number;
  }

  if (unsupported.length > 0) {
    throw new Error(
      `GET /communication/announcements does not support the filter(s) ${unsupported.join(', ')}. ` +
        `CommAnnouncementsQueryDto declares ${ANNOUNCEMENT_QUERY_KEYS.join(', ')}; ` +
        'sending anything else is rejected by the backend validation pipe.',
    );
  }

  return query;
}
