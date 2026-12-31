import { API_OPERATIONS as ops } from '@brightpath/shared/api';
import { z } from 'zod';
import { backendApi } from './backendApi';
import { planError } from './plan-features';

const path = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');
const entry = z.object({ entitlement_key: z.string(), operation_id: z.string() });
const summary = z.object({
  map_version: z.number(), state: z.string(), reason: z.string(), entry_count: z.number(),
  drafted_by: z.string().nullable(), drafted_at: z.string(),
  approved_by: z.string().nullable(), approved_at: z.string().nullable(),
});
const detail = summary.extend({ entries: z.array(entry) });
const page = z.object({
  operator_id: z.string().min(1), items: z.array(summary), next_cursor: z.number().nullable(),
});
const choices = z.object({
  items: z.array(z.object({ value: z.string(), name: z.string() })),
  next_cursor: z.string().nullable(),
});

export type MapEntry = z.infer<typeof entry>;
export type MapSummary = z.infer<typeof summary>;
export type MapDraft = { reason: string; entries: MapEntry[] };
export type MapChoice = z.infer<typeof choices>['items'][number];

function payload(body: unknown) {
  return body && typeof body === 'object' && 'success' in body && 'data' in body ? body.data : body;
}

const versioned = (operation: { path: string }, version: number) =>
  path(operation).replace('{version}', String(version));

const writeHeaders = (intent: string) => ({
  headers: { 'Idempotency-Key': intent, 'X-Request-Id': crypto.randomUUID() },
  ownOutcomeNotice: true,
});

export async function listMaps(after?: number) {
  const { data } = await backendApi.get(path(ops.EntitlementOperationMapController_list), {
    params: { cursor: after },
  });
  return page.parse(payload(data));
}

/** Every choice of one kind: the server pages at 100, and a picker needs them all. */
export async function listMapChoices(kind: 'feature' | 'operation') {
  const all: MapChoice[] = [];
  let cursor: string | undefined;
  do {
    const { data } = await backendApi.get(path(ops.EntitlementOperationMapController_choices), {
      params: { kind, cursor, limit: 100 },
    });
    const next = choices.parse(payload(data));
    all.push(...next.items);
    cursor = next.next_cursor ?? undefined;
  } while (cursor);
  return all;
}

export async function readMap(version: number) {
  const { data } = await backendApi.get(versioned(ops.EntitlementOperationMapController_read, version));
  return detail.parse(payload(data));
}

export async function draftMap(draft: MapDraft, intent: string) {
  const { data } = await backendApi.post(
    path(ops.EntitlementOperationMapController_draft),
    { ...draft, intent_id: intent },
    writeHeaders(intent),
  );
  return detail.parse(payload(data));
}

export async function publishMap(version: number, intent: string) {
  const { data } = await backendApi.post(
    versioned(ops.EntitlementOperationMapController_publish, version),
    { intent_id: intent },
    writeHeaders(intent),
  );
  const result = detail.parse(payload(data));
  if (result.state !== 'approved') throw new Error('Publication not confirmed');
  return result;
}

export function mapError(error: unknown, writing = false): string {
  const text = planError(error, writing);
  if (writing) return text;
  return 'Could not load. Try again.';
}
