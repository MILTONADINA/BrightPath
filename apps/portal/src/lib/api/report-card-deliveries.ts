/**
 * Feature 31 FR-045/FR-046 (J169): delivery policy drafts and versions. Thin
 * client over backend/src/record-boundaries/report-cards/report-card-delivery-*
 * controllers. The school is the server's; it is never sent.
 */
import { backendApi } from './backendApi';

const PATH = '/report-cards/deliveries';
const PAGE_LIMIT = 100;
/** Pages read before the screen stops and withholds publishing. */
const MAX_PAGES = 20;

export interface DeliveryDraft {
  id: string;
  channels: string[];
  recipient_relationships: string[];
  effective_from: string;
  effective_to: string | null;
  prepared_by: string;
}

export interface DeliveryVersion extends DeliveryDraft {
  version_no: number;
  published_by: string;
}

export interface DeliveryDecision {
  intent_id: string;
  reason: string;
  evidence: string;
  provenance: string;
}

interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

async function fetchAll<T>(path: string): Promise<{ items: T[]; complete: boolean }> {
  const items: T[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params: Record<string, string | number> = { limit: PAGE_LIMIT, ...(cursor ? { cursor } : {}) };
    const body: Page<T> = (await backendApi.get<Page<T>>(path, { params })).data;
    if (!Array.isArray(body?.items)) throw new Error('Unreadable delivery policy page');
    items.push(...body.items);
    cursor = body.next_cursor;
    if (!cursor) return { items, complete: true };
  }
  return { items, complete: false };
}

export const fetchDeliveryDrafts = () => fetchAll<DeliveryDraft>(`${PATH}/policy-drafts`);
export const fetchDeliveryVersions = () => fetchAll<DeliveryVersion>(`${PATH}/policy-versions`);

export async function saveDeliveryDraft(
  body: DeliveryDecision & {
    channels: string[];
    recipient_relationships: string[];
    effective_from: string;
    effective_to: string | null;
  },
): Promise<void> {
  await backendApi.post(`${PATH}/policy-drafts`, body);
}

export async function publishDeliveryDraft(
  body: DeliveryDecision & { draft_id: string; base_version: number },
): Promise<void> {
  await backendApi.post(`${PATH}/policy-versions`, body);
}
