/**
 * b0101: the calls of the policy, offering and application screens. Every
 * reference a person sends is picked from one of these server lists.
 */
import { backendApi } from '@/lib/backend-api';

export interface Page<T> {
  data: T[];
  next_cursor: string | null;
}

export type DraftKind = 'policy' | 'offering';

export interface Draft {
  id: string;
  subject_key: string;
  version: number;
  content: Record<string, unknown>;
  created_at: string;
  publishable: boolean;
}

export interface Named {
  id: string;
  title?: string;
  name?: string;
  code?: string;
}

export async function fetchPage<T>(
  path: string,
  organizationId: string,
  after: string | null,
): Promise<Page<T>> {
  const params: Record<string, string | number> = { organization_id: organizationId, limit: 25 };
  if (after) params.after = after;
  const response = await backendApi.get<Page<T>>(`/tertiary/${path}`, { params });
  return response.data;
}

/** One write, identified by its intent both in the body and the header. */
export async function send<T>(path: string, content: object, intentId: string): Promise<T> {
  const response = await backendApi.post<T>(
    `/tertiary/${path}`,
    { ...content, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return response.data;
}
