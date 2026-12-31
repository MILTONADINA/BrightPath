/**
 * Feature 09 FR-031: the governed bulk notice calls, through the published
 * operations. School, tenant and recipients are never sent.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backend-api-client';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

const at = (path: string) => path.replace(/^\/api\/v1/, '');
const AUDIENCES = at(API_OPERATIONS.BulkNoticeController_audiences.path);
const OWN = at(API_OPERATIONS.BulkNoticeController_listOwn.path);
const PENDING = at(API_OPERATIONS.BulkNoticeController_listPending.path);
const DRAFT = at(API_OPERATIONS.BulkNoticeController_draft.path);
const DECIDE = at(API_OPERATIONS.BulkNoticeController_decide.path);

export interface Audience {
  class_id: string;
  class_name: string;
}

export interface LeftOut {
  will_receive: number;
  /** Null when fewer than 5 are left out. */
  total: number | null;
  by_reason:
    | {
        reason: 'consent_withdrawn' | 'blocked' | 'opted_out' | 'no_current_relationship';
        count: number;
      }[]
    | null;
}

export interface Notice {
  id: string;
  class_name: string;
  title: string;
  body: string;
  status: 'pending' | 'sent' | 'rejected';
  estimated_count: number;
  recipient_count: number;
  requested_by_me: boolean;
  left_out?: LeftOut;
}

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export interface NoticeDraft {
  intent_id: string;
  class_id: string;
  title: string;
  body: string;
}

export type NoticeQueue = 'own' | 'pending';

async function readPage<T>(url: string, cursor: string | null): Promise<Page<T>> {
  const { data } = await backendApi.get(url, {
    params: { limit: 100, ...(cursor ? { cursor } : {}) },
  });
  const page = unwrapEnvelope<Page<T>>(data);
  // A shape that is not a page is a failed read, never an empty one.
  if (!page || !Array.isArray(page.items)) throw new Error('Could not load.');
  return page;
}

export const readAudiences = (cursor: string | null) => readPage<Audience>(AUDIENCES, cursor);

export const readNotices = (queue: NoticeQueue, cursor: string | null) =>
  readPage<Notice>(queue === 'own' ? OWN : PENDING, cursor);

export async function draftNotice(draft: NoticeDraft): Promise<void> {
  await backendApi.post(DRAFT, draft);
}

export async function decideNotice(id: string, decision: 'approve' | 'reject'): Promise<void> {
  await backendApi.post(DECIDE.replace(/(\{id\}|:id)/, encodeURIComponent(id)), { decision });
}

/** A 4xx answer is a refusal; anything else may or may not have been stored. */
export function writeFailure(error: unknown): string {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (status === 403) return 'You are not allowed to do this. A second person must decide a notice.';
  if (status === 422) return 'No guardian of this class can be reached, or the class is too large.';
  if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return 'The request was refused. Reload and check the notice.';
  }
  return 'We could not confirm the result. Try again.';
}
