/** Same-origin calls; the shared transport asks for a second factor and resends. */
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

export interface Operation {
  method: string;
  path: string;
}

export interface Page<T> {
  items: T[];
  nextAfter: string | null;
}

export async function call<T>(
  operation: Operation,
  options: { draftId?: string; params?: object; data?: object; intentId?: string } = {},
): Promise<T> {
  const { data } = await backendApi.request({
    method: operation.method,
    url: operation.path
      .replace('/api/v1', '')
      .replace('{draftId}', encodeURIComponent(options.draftId ?? '')),
    params: options.params,
    data: options.data,
    headers: options.intentId ? { 'Idempotency-Key': options.intentId } : undefined,
  });
  return unwrapEnvelope<T>(data);
}
