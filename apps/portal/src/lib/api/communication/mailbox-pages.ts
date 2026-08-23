import { backendApi } from '../backendApi';

/**
 * Mailbox paging for GET /communication/messages.
 *
 * The endpoint is a NUMBERED-page mailbox: `CommMessagesQueryDto` declares
 * `page`, `limit` (max 100), `folder` (default `inbox`) and `search`, and
 * `listMessages` answers `{ data, meta: { total, page, limit, hasMore } }`.
 *
 * Two things went wrong before this helper existed (INV-TRUTH-004):
 *  - the caller asked for one 50-row page and then reported `rows.length` as
 *    the mailbox TOTAL, dropping the `meta.total`/`meta.hasMore` the server
 *    had just sent;
 *  - it never sent `folder`, so the server's default (inbox) came back and the
 *    "Sent" view filtered that inbox page by `sender_id === userId` — an empty
 *    partition, rendered as "0 sent messages".
 *
 * Completeness is required here because the result is COUNTED, so the pager
 * walks `meta.hasMore` to exhaustion — but under an explicit ceiling
 * (INV-TRUTH-006): a mailbox larger than the ceiling is reported as an error,
 * never silently truncated back into the same wrong answer.
 */

export type MailboxFolder = 'inbox' | 'sent' | 'archived';

/** CommMessagesQueryDto: `@Max(100)` on `limit`. */
export const MAILBOX_PAGE_SIZE = 100;

/** Ceiling on rows materialised for one mailbox view. */
export const MAILBOX_MAX_MESSAGES = 1000;

interface MailboxPageMeta {
  total?: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

function pageOf<T>(payload: unknown): { rows: T[]; meta?: MailboxPageMeta } {
  // A bare array is the legacy/unpaginated answer: complete by definition.
  if (Array.isArray(payload)) return { rows: payload as T[] };
  const body = payload as { data?: unknown; meta?: MailboxPageMeta } | null;
  if (body && Array.isArray(body.data)) {
    return { rows: body.data as T[], meta: body.meta };
  }
  throw new Error(
    'GET /communication/messages returned neither a list nor a { data, meta } page',
  );
}

function hasMoreFrom(meta: MailboxPageMeta | undefined): boolean | undefined {
  if (typeof meta?.hasMore === 'boolean') return meta.hasMore;
  if (
    typeof meta?.total === 'number' &&
    typeof meta?.page === 'number' &&
    typeof meta?.limit === 'number'
  ) {
    return meta.page * meta.limit < meta.total;
  }
  return undefined;
}

/**
 * Every message in `folder`, or a thrown error. Never a silently capped slice.
 */
export async function fetchMailboxRows<T>(
  folder: MailboxFolder,
  pageSize: number = MAILBOX_PAGE_SIZE,
): Promise<T[]> {
  const limit = Math.min(Math.max(Math.trunc(pageSize) || MAILBOX_PAGE_SIZE, 1), MAILBOX_PAGE_SIZE);
  const rows: T[] = [];
  let page = 1;

  for (;;) {
    const { data } = await backendApi.get('/communication/messages', {
      params: { folder, page, limit },
    });
    const current = pageOf<T>(data);
    rows.push(...current.rows);

    const hasMore = hasMoreFrom(current.meta);
    if (hasMore === undefined) {
      // No completeness signal at all. A short page can only be the end; a full
      // page might not be, and guessing is the defect this helper exists for.
      if (current.rows.length < limit) return rows;
      throw new Error(
        'GET /communication/messages returned a full page with no page metadata, so the mailbox cannot be reported as complete',
      );
    }
    if (!hasMore) return rows;
    if (current.rows.length === 0) {
      throw new Error(
        'GET /communication/messages claimed more messages but returned an empty page',
      );
    }
    if (rows.length >= MAILBOX_MAX_MESSAGES) {
      throw new Error(
        `This mailbox holds more than ${MAILBOX_MAX_MESSAGES} messages. Narrow it with a search or a date filter — showing the first ${MAILBOX_MAX_MESSAGES} and calling that the total would be wrong.`,
      );
    }
    page += 1;
  }
}
