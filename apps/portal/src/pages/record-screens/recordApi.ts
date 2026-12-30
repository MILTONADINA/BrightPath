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

/** Rows of a list answer, whether it is a bare array or `{ data }` / `{ items }`. */
export function rowsOf(body: unknown): Row[] {
  if (Array.isArray(body)) return body as Row[];
  const page = (body ?? {}) as { data?: unknown; items?: unknown };
  if (Array.isArray(page.data)) return page.data as Row[];
  return Array.isArray(page.items) ? (page.items as Row[]) : [];
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export const personLabel = (row: Row) => {
  const user = (row.users ?? row.user ?? {}) as Row;
  const name = [row.first_name ?? user.first_name, row.last_name ?? user.last_name].map(text).join(' ').trim();
  const number = text(row.admission_number) || text(row.staff_number) || text(row.employee_number);
  return [name || text(row.full_name) || 'Unnamed person', number].filter(Boolean).join(' · ');
};

export const namedLabel = (row: Row) =>
  [text(row.name) || 'Unnamed', text(row.code) || text(row.sport)].filter(Boolean).join(' · ');

/** A server list as choices: the only source of an id a form may send. */
export async function fetchChoices(
  key: OperationKey,
  label: (row: Row) => string,
  params?: CallOptions['params'],
): Promise<Choice[]> {
  const body = await callOperation<unknown>(key, { params });
  return rowsOf(body).map((row) => ({ value: text(row.id), label: label(row) }));
}

/**
 * The narrow read of the record screens: id, name and position at the school
 * the session acts in, answered to a drafting grant or a nomination.
 */
export async function recordChoices(kind: 'staff' | 'learner' | 'department' | 'subject' | 'team'): Promise<Choice[]> {
  const body = await callOperation<unknown>('RecordChoicesController_list', { params: { kind, limit: 100 } });
  return rowsOf(body).map((row) => ({
    value: text(row.id),
    label: [text(row.display_name), text(row.position)].filter(Boolean).join(' · '),
  }));
}

export const studentChoices = () => recordChoices('learner');
export const staffChoices = () => recordChoices('staff');
export const departmentChoices = () => recordChoices('department');
export const subjectChoices = () => recordChoices('subject');
export const teamChoices = () => recordChoices('team');
