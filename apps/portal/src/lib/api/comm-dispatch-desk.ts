/**
 * features/feature-09 FR-023 send screen: the four paged reads of
 * backend/src/communication/dispatch-desk/. The server decides each by the
 * stored communication.dispatch grant at the named school.
 */
import { backendApi } from './backendApi';

const BASE = '/communication/dispatch-desk';
export const DESK_PAGE_SIZE = 25;

export interface DeskPage<T> {
  items: T[];
  total: number;
  next_cursor: string | null;
}
export interface DeskAudience {
  id: string;
  purpose: string;
  locale: string;
  version: number;
  conversation_title: string | null;
  member_count: number;
}
export interface DeskMessage {
  id: string;
  excerpt: string;
  written_at: string | null;
}
export interface DeskPreview {
  body: string;
  reviewed_digest: string;
  members: number;
  will_receive: number;
  will_not_receive: number;
  reasons: Record<string, number>;
}
export interface DeskSent {
  dispatch_ref: string;
  purpose: string;
  sent_at: string;
  recipients: Record<'pending' | 'accepted' | 'failed' | 'suppressed' | 'indeterminate', number>;
}

async function page<T>(path: string, school: string, cursor: string | null, extra = {}) {
  const { data } = await backendApi.get<DeskPage<T>>(`${BASE}/${path}`, {
    params: { organization_id: school, limit: DESK_PAGE_SIZE, ...extra, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export const fetchDeskAudiences = (school: string, cursor: string | null) =>
  page<DeskAudience>('audiences', school, cursor);
export const fetchDeskMessages = (school: string, audienceRef: string, cursor: string | null) =>
  page<DeskMessage>('messages', school, cursor, { audience_ref: audienceRef });
export const fetchDeskSent = (school: string, cursor: string | null) =>
  page<DeskSent>('sent', school, cursor);

export async function fetchDeskPreview(school: string, audienceRef: string, messageRef: string) {
  const { data } = await backendApi.get<DeskPreview>(`${BASE}/preview`, {
    params: { organization_id: school, audience_ref: audienceRef, message_ref: messageRef },
  });
  return data;
}
