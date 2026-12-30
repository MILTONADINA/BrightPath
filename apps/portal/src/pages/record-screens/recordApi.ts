/**
 * Same-origin BFF calls for the record screens. Paths come from the generated
 * API_OPERATIONS; path values are encoded and always come from a server answer.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

export type OperationKey = keyof typeof API_OPERATIONS;

export interface CallOptions {
  path?: Record<string, string>;
  params?: Record<string, string | number | undefined>;
  data?: object;
  headers?: Record<string, string>;
}

export async function callOperation<T>(key: OperationKey, options: CallOptions = {}): Promise<T> {
  const operation = API_OPERATIONS[key];
  const url = operation.path
    .replace('/api/v1', '')
    .replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(options.path?.[name] ?? ''));
  const { data } = await backendApi.request({
    method: operation.method,
    url,
    params: options.params,
    data: options.data,
    headers: options.headers,
  });
  return unwrapEnvelope<T>(data);
}

export interface Choice {
  value: string;
  label: string;
}

type Row = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export type ChoiceKind = 'staff' | 'learner' | 'department' | 'subject' | 'team';

/**
 * One page of the narrow read of the record screens: id, name and position at
 * the school the session acts in. `q` searches names, `cursor` reads on, `ids`
 * names rows already on screen.
 */
export async function recordChoicePage(
  kind: ChoiceKind,
  params: { q?: string; cursor?: string; ids?: string },
): Promise<{ choices: Choice[]; nextCursor: string | null }> {
  const body = await callOperation<{ data?: Row[]; meta?: { nextCursor?: string | null } }>(
    'RecordChoicesController_list',
    { params: { kind, limit: 100, ...params } },
  );
  return {
    choices: (body?.data ?? []).map((row) => ({
      value: text(row.id),
      label: [text(row.display_name), text(row.position)].filter(Boolean).join(' · '),
    })),
    nextCursor: body?.meta?.nextCursor ?? null,
  };
}
