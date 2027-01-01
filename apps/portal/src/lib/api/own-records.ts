/**
 * Feature 30 FR-100/101: the reader's own fee records, and a guardian's view of
 * a child's, through NestJS. The server decides by the live relationship; these
 * calls name no learner except a child picked from the server's own list.
 */
import type { OwnRecordPage } from './own-records.types';
import { backendApi } from './backendApi';

export type { OwnChild, OwnInvoice, OwnPayment } from './own-records.types';

const PAGE_SIZE = 25;
const PICKER_SIZE = 100;

export async function fetchOwnRecordPage<T>(path: string, after: string | null): Promise<OwnRecordPage<T>> {
  const limit = path === '/own-records/children' ? PICKER_SIZE : PAGE_SIZE;
  const { data } = await backendApi.get<OwnRecordPage<T>>(path, {
    params: after ? { after, limit } : { limit },
  });
  return data;
}

/** The fee paths of the reader, or of one child of the reader. */
export function feePaths(childId: string | null) {
  const base = childId
    ? `/own-records/children/${encodeURIComponent(childId)}`
    : '/own-records/fees';
  return { invoices: `${base}/invoices`, payments: `${base}/payments` };
}
