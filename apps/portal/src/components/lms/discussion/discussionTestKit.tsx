/**
 * Shared fixtures for the feature-67 portal tests (test-only module; nothing
 * in production imports it). Each test file declares its own
 * `vi.mock('@/lib/api/backend-api-client', ...)` and passes its mocks here.
 */

import type { ReactElement } from 'react';
import { expect } from 'vitest';
import { fireEvent, render, screen, waitFor, within, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { LmsContributionView, LmsThreadPage } from '@/lib/api/lms/discussion';
import { ThreadView } from './ThreadView';

export const FORUM = '10000000-0000-4000-8000-000000000001';
export const TOPIC = '20000000-0000-4000-8000-000000000002';
export const REPLY = '30000000-0000-4000-8000-000000000003';
export const AUTHOR = '40000000-0000-4000-8000-000000000004';
export const OTHER = '50000000-0000-4000-8000-000000000005';
export const DECISION = '60000000-0000-4000-8000-000000000006';
export const CASE_ID = '70000000-0000-4000-8000-000000000007';

export const ROOT_BODY = 'Why do leaves change colour in the dry season?';
export const REPLY_BODY = 'Chlorophyll breaks down and other pigments show.';

export function contribution(over: Partial<LmsContributionView> = {}): LmsContributionView {
  return {
    id: REPLY,
    parent_id: TOPIC,
    author_id: AUTHOR,
    created_at: '2026-11-01T09:00:00.000Z',
    version: 3,
    body: REPLY_BODY,
    state: 'visible',
    pinned: false,
    endorsed_version: null,
    ...over,
  };
}

export function rootTopic(over: Partial<LmsContributionView> = {}): LmsContributionView {
  return contribution({
    id: TOPIC,
    parent_id: null,
    author_id: OTHER,
    created_at: '2026-11-01T08:00:00.000Z',
    version: 1,
    body: ROOT_BODY,
    ...over,
  });
}

export function threadPage(
  items: LmsContributionView[],
  extra: Partial<LmsThreadPage> = {},
): { data: LmsThreadPage } {
  return { data: { items, next_cursor: null, ...extra } };
}

/** An axios-shaped refusal in the canonical `{ error: { code } }` envelope. */
export function refusal(code: string, status: number): Error {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, error: { code, message: 'refused' } } },
  });
}

/** A lost response: no envelope, so the caller may retry the same intent. */
export function lostResponse(): Error {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export function withQueryClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function renderThread(topicId: string = TOPIC): RenderResult {
  return withQueryClient(<ThreadView topicId={topicId} />);
}

/** The always-mounted live region (may be aria-hidden while a dialog exits). */
export function liveRegion(): HTMLElement {
  return screen.getByRole('status', { hidden: true });
}

/** Waits until no dialog is mounted (exit transition finished). */
export async function dialogClosed() {
  await waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument());
}

/**
 * A tiny stand-in for the server's thread read: `get` answers with whatever
 * page the test last set, so refetch order never matters.
 */
export function serverThread(get: { mockImplementation: (fn: () => Promise<unknown>) => unknown }) {
  let current: { data: LmsThreadPage } = threadPage([]);
  get.mockImplementation(() => Promise.resolve(current));
  return {
    set(page: { data: LmsThreadPage }) {
      current = page;
    },
  };
}

/** The contribution card (article) that shows `text`. */
export function cardOf(text: string | RegExp): HTMLElement {
  const card = screen.getByText(text).closest('article');
  if (!card) throw new Error('no contribution card for that text');
  return card as HTMLElement;
}

/**
 * Opens the dialog behind `buttonName` (inside `scope` when given, else the
 * first match on the page) and returns the dialog.
 */
export function openDialog(buttonName: RegExp, scope?: HTMLElement): HTMLElement {
  const button = scope
    ? within(scope).getByRole('button', { name: buttonName })
    : screen.getAllByRole('button', { name: buttonName })[0];
  fireEvent.click(button);
  return screen.getByRole('dialog');
}

export function fillReason(dialog: HTMLElement, reason: string) {
  fireEvent.change(within(dialog).getByRole('textbox', { name: /^reason/i }), {
    target: { value: reason },
  });
}

export function submitDialog(dialog: HTMLElement, actionName: RegExp) {
  fireEvent.click(within(dialog).getByRole('button', { name: actionName }));
}

type PostCall = [string, Record<string, unknown>, { headers: Record<string, string> }];

/** The n-th (0-based) call of a mocked `backendApi.post`. */
export function postCall(post: { mock: { calls: unknown[][] } }, n: number): PostCall {
  return post.mock.calls[n] as PostCall;
}

/** The body intent id and the Idempotency-Key header must be one value. */
export function intentOf(call: PostCall): string {
  const intent = call[1].intent_id as string;
  if (call[2].headers['Idempotency-Key'] !== intent) {
    throw new Error('Idempotency-Key header and body intent_id differ');
  }
  return intent;
}
