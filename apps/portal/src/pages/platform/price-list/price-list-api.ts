/** Operator price list routes (feature 36 FR-031/FR-032). Amounts stay text. */
import { useState } from 'react';
import { backendApi } from '@/lib/api/backend-api-client';
import { apiErrorCode } from '@/lib/api/step-up-signal';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export const PRICE_LIST_PATH = '/platform-admin/price-list';
/**
 * Presentation gate only: GET /me/capabilities answers this id to an operator
 * the signed roster names for a price duty and who holds a live grant. The
 * backend decides each call again.
 */
export const PRICE_LIST_ENTRY_OPERATION = 'platform.pricing.version.list';

export const KINDS = [
  { value: 'price_list', label: 'Price list' },
  { value: 'region_map', label: 'Country regions' },
  { value: 'trial_terms', label: 'Trial terms' },
] as const;
export type Kind = (typeof KINDS)[number]['value'];
export const REGIONS = ['KENYA', 'AFRICA', 'WORLD'] as const;

export interface PriceVersion {
  id: string;
  kind: Kind;
  state: 'draft' | 'approved' | 'superseded' | 'unapproved';
  effective_at: string;
  payload: Record<string, unknown>;
  drafted_at: string;
  approved_at: string | null;
  version_id: string | null;
}
interface Page { items: PriceVersion[]; next_cursor: string | null }

const PAGE_LIMIT = 100;
const MAX_PAGES = 20;

/** Every version of a kind: an approval must name exactly what it replaces. */
export async function readVersions(kind: Kind): Promise<PriceVersion[]> {
  const items: PriceVersion[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params: Record<string, string | number> = { kind, limit: PAGE_LIMIT };
    if (cursor) params.cursor = cursor;
    const { data } = await backendApi.get<Page>('/platform/pricing/versions', { params });
    items.push(...data.items);
    cursor = data.next_cursor;
    if (!cursor) return items;
  }
  throw new Error('Too many price versions to show');
}

/**
 * One intent id for one request content: a step-up, a lost answer, an undone
 * edit and a reopened dialog send the same id, so the server applies it once.
 * A confirmed write is forgotten, so the same values can be drafted again.
 */
export function useContentIntents() {
  const [intents] = useState(() => {
    const ids = new Map<string, string>();
    return {
      async send(content: object, write: (intentId: string) => Promise<unknown>): Promise<void> {
        const key = JSON.stringify(content);
        const intentId = ids.get(key) ?? newIntentId();
        ids.set(key, intentId);
        await write(intentId);
        ids.delete(key);
      },
    };
  });
  return intents;
}
export type ContentIntents = ReturnType<typeof useContentIntents>;

export type DraftContent = { kind: Kind; effective_at: string } & Record<string, unknown>;

export function draftVersion(content: DraftContent, intents: ContentIntents): Promise<void> {
  return intents.send(content, (intentId) =>
    backendApi.post('/platform/pricing/versions', { ...content, intent_id: intentId }));
}

export function approveVersion(draftId: string, supersedes: string[], intents: ContentIntents): Promise<void> {
  return intents.send({ draftId, supersedes }, (intentId) =>
    backendApi.post(`/platform/pricing/versions/${encodeURIComponent(draftId)}/approve`, {
      intent_id: intentId, supersedes_version_ids: supersedes,
    }));
}

/** FR-032: the server refuses a draft once a later draft of its kind exists. */
export function hasNewerDraft(draft: PriceVersion, all: PriceVersion[]): boolean {
  const at = Date.parse(draft.drafted_at);
  return all.some((item) => item.state !== 'unapproved' && Date.parse(item.drafted_at) > at);
}

/** What the server cancels on approval: approved versions scheduled later. */
export function replacedBy(draft: PriceVersion, all: PriceVersion[]): string[] {
  const from = Date.parse(draft.effective_at);
  return all.flatMap((item) =>
    item.state === 'approved' && item.version_id && Date.parse(item.effective_at) > from
      ? [item.version_id] : []);
}

const REFUSALS: Readonly<Record<string, string>> = {
  same_person: 'A different operator must approve this draft.',
  already_approved: 'This draft is already approved.',
  not_newest_draft: 'A newer draft exists. Close this and approve the newest one.',
  effective_in_past: 'The start time must be in the future.',
  effective_not_later: 'Another version makes this start time unusable. Make a new draft.',
  supersedes_not_stated: 'The scheduled versions changed. Close this and open it again.',
  invalid_payload: 'The values are not valid.',
  intent_conflict: 'This request was already used. Close this and try again.',
};

/** FR-032: who may use the price list, and who may approve a waiting draft. */
export const WHO_MAY_USE =
  'Only an operator named on the signed operator roster and holding a live platform operator grant '
  + 'can use the price list.';
export const WHO_MAY_APPROVE =
  'Only a different operator, named on the signed operator roster to approve prices and holding '
  + 'a live platform operator grant, can approve this draft.';

export const isNotGranted = (error: unknown): boolean =>
  apiErrorCode(error) === 'LIFECYCLE.OPERATION.NOT_GRANTED';

/** A write needs a fresh step-up of this session before it is sent. */
export const STEP_UP_PURPOSE = 'PLATFORM_TENANT_LIFECYCLE';
export class NotConfirmed extends Error {}

export function refusalMessage(error: unknown): string {
  if (error instanceof NotConfirmed) return 'Confirmation cancelled or unavailable. Nothing was sent.';
  if (isNotGranted(error)) return WHO_MAY_USE;
  if (apiErrorCode(error) === 'LIFECYCLE.STEP_UP.REQUIRED') {
    return 'Confirmation expired. Confirm your identity again.';
  }
  const reason = (error as { response?: { data?: { error?: { details?: { reason?: unknown } } } } })
    ?.response?.data?.error?.details?.reason;
  if (typeof reason === 'string' && REFUSALS[reason]) return REFUSALS[reason];
  return isSaveOutcomeUnknown(error)
    ? 'The outcome is not known. Send it again to finish; it is applied once.'
    : 'The request did not complete. Try again.';
}
