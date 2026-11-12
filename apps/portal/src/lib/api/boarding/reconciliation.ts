/**
 * Boarding reconciliation items (US-06.8, FR-008; also BP-BOARDING-OCCUPANCY-001).
 *
 * GET /boarding/reconciliation-items lists open uncertain-occupancy,
 * out-of-order transition and overdue/discrepant return items for the caller's
 * dormitories. POST /boarding/reconciliation-items/:id/resolve appends a
 * resolution fact (ResolveReconciliationDto: resolution, reason, base_version,
 * intent_id). Resolving never edits or deletes an observation and closes no
 * incident or health workflow.
 *
 * The closed resolution set is not named by the feature spec or BLUEPRINT, so
 * the portal never invents one: it offers only the resolutions the server lists
 * for each item in `resolution_options`. An item without options cannot be
 * resolved from this screen.
 */

import { backendApi } from '../backendApi';
import {
  boundedLimit,
  intentConfig,
  toBoardingPage,
  unwrapData,
  type BoardingPage,
  type MutationIntent,
} from './intent';

/** One observation kept on an item; both sides are always shown. */
export interface ReconciliationObservation {
  /** Short label of what was observed (e.g. "Departure recorded", "Return recorded"). */
  label: string;
  /** Observed value, as the server projects it (no welfare or contact detail). */
  value: string | null;
  observed_at: string | null;
  observed_by: string | null;
}

export interface ReconciliationItem {
  id: string;
  /** Item kind, e.g. UNCERTAIN_OCCUPANCY, TRANSITION_OUT_OF_ORDER, RETURN_OVERDUE, RETURN_DISCREPANCY. */
  kind: string;
  /** Item version the resolver read; a newer one answers STALE_VERSION. */
  version: number;
  learner_label: string | null;
  created_at: string | null;
  observations: ReconciliationObservation[];
  /** The closed resolution values the server admits for this item. */
  resolution_options: string[];
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function normalizeObservation(raw: unknown): ReconciliationObservation | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const label = asString(record.label) ?? asString(record.kind) ?? asString(record.source);
  if (!label) return null;
  return {
    label,
    value:
      asString(record.value) ??
      asString(record.state) ??
      asString(record.physical_state) ??
      asString(record.status),
    observed_at: asString(record.observed_at),
    observed_by: asString(record.observed_by),
  };
}

/** Normalize one wire item; malformed items are dropped rather than guessed at. */
export function normalizeReconciliationItem(raw: unknown): ReconciliationItem | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const id = asString(record.id);
  const kind = asString(record.kind);
  const version = record.version ?? record.base_version;
  if (!id || !kind || typeof version !== 'number' || !Number.isInteger(version)) return null;
  const observations = Array.isArray(record.observations)
    ? record.observations
        .map(normalizeObservation)
        .filter((o): o is ReconciliationObservation => o !== null)
    : [];
  const options = Array.isArray(record.resolution_options)
    ? record.resolution_options.filter((o): o is string => typeof o === 'string' && o.length > 0)
    : [];
  return {
    id,
    kind,
    version,
    learner_label: asString(record.learner_label),
    created_at: asString(record.created_at) ?? asString(record.opened_at),
    observations,
    resolution_options: options,
  };
}

export interface ReconciliationListParams {
  after?: string;
  limit?: number;
}

/** One bounded page of open items (cursor, at most 100). */
export async function listReconciliationItems(
  params: ReconciliationListParams = {},
): Promise<BoardingPage<ReconciliationItem>> {
  const query: Record<string, string | number> = { limit: boundedLimit(params.limit) };
  if (params.after) query.after = params.after;
  const { data } = await backendApi.get('/boarding/reconciliation-items', { params: query });
  const page = toBoardingPage<unknown>(data);
  return {
    rows: page.rows
      .map(normalizeReconciliationItem)
      .filter((item): item is ReconciliationItem => item !== null),
    nextCursor: page.nextCursor,
  };
}

export interface ResolveReconciliationInput {
  resolution: string;
  reason: string;
  baseVersion: number;
}

/** POST /boarding/reconciliation-items/:id/resolve (ResolveReconciliationDto). */
export async function resolveReconciliationItem(
  itemId: string,
  input: ResolveReconciliationInput,
  intent: MutationIntent,
): Promise<unknown> {
  const body = {
    resolution: input.resolution,
    reason: input.reason,
    base_version: input.baseVersion,
    intent_id: intent.intentId,
  };
  const { data } = await backendApi.post(
    `/boarding/reconciliation-items/${encodeURIComponent(itemId)}/resolve`,
    body,
    intentConfig(intent),
  );
  return unwrapData<unknown>(data);
}
