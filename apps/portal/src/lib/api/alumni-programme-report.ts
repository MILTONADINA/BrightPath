// Feature 45 FR-007 / US-45.5 mentorship programme report and event
// inventories. Calls the NestJS backend only, never Supabase.
//
// The wire types are HAND-MIRRORED from
// backend/src/alumni/dto/alumni-mentorship-measures.dto.ts,
// backend/src/alumni/alumni-mentorship-measures.service.ts and
// reportMeasure() in backend/src/common/graph-alumni-directory-mentorship-policy-helper.ts.
// backend/openapi.json is not regenerated this round; these mirrors stand in
// for a generated projection until the integrator regenerates it.
//
// Every mutation sends the Idempotency-Key header and a body intent_id with
// the SAME value, minted once per user intent and reused unchanged on retry.

import { backendApi } from './backendApi';

/** MENTORSHIP_MEASURE_KINDS (backend order). */
export const PROGRAMME_MEASURE_KINDS = ['CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME'] as const;
export type ProgrammeMeasureKind = (typeof PROGRAMME_MEASURE_KINDS)[number];

/**
 * One measure as the server reports it. NOT_COLLECTED and SUPPRESSED carry no
 * figures at all; only COLLECTED carries exact counts.
 */
export type ProgrammeMeasure =
  | { kind: ProgrammeMeasureKind; status: 'NOT_COLLECTED' }
  | { kind: ProgrammeMeasureKind; status: 'SUPPRESSED' }
  | {
      kind: ProgrammeMeasureKind;
      status: 'COLLECTED';
      observed: number;
      denominator: number;
      missing: number;
      /** observed / denominator, as returned (0..1). */
      completeness: number;
    };

export interface ProgrammeReport {
  /** Current approved, un-killed inventory id; null when none covers today. */
  inventoryId: string | null;
  generatedAt: string | null;
  measures: ProgrammeMeasure[];
}

/** Mirrors AlumniMentorshipInventoryDto (minus intent_id). */
export interface EventInventoryInput {
  purpose: string;
  measure_kinds: ProgrammeMeasureKind[];
  denominator_rule: string;
  nonresponse_rule: string;
  retention_rule: string;
  /** ISO-8601 */
  effective_from: string;
  /** ISO-8601; omitted for an open-ended inventory. */
  effective_to?: string;
}

/** Inventory row fields the portal keeps (actor ids are dropped). */
export interface EventInventory {
  id: string;
  purpose: string | null;
  measure_kinds: ProgrammeMeasureKind[];
  denominator_rule: string | null;
  nonresponse_rule: string | null;
  retention_rule: string | null;
  approved_at: string | null;
  effective_from: string | null;
  effective_to: string | null;
  kill_switch: boolean;
}

export interface EventInventoryKill {
  id: string;
  kill_switch: boolean;
}

// ---- Projections ----

type Row = Record<string, unknown>;

function asRow(v: unknown): Row {
  return typeof v === 'object' && v !== null ? (v as Row) : {};
}

function str(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

function count(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

function isKind(v: unknown): v is ProgrammeMeasureKind {
  return typeof v === 'string' && (PROGRAMME_MEASURE_KINDS as readonly string[]).includes(v);
}

/**
 * A measure is COLLECTED only when every figure is present and coherent.
 * Anything else is treated as NOT_COLLECTED: an incomplete or malformed row
 * must never be shown as a figure (FR-007).
 */
export function toProgrammeMeasure(row: unknown): ProgrammeMeasure | null {
  const r = asRow(row);
  if (!isKind(r.kind)) return null;
  const kind = r.kind;
  if (r.status === 'SUPPRESSED') return { kind, status: 'SUPPRESSED' };
  if (r.status !== 'COLLECTED') return { kind, status: 'NOT_COLLECTED' };
  const observed = count(r.observed);
  const denominator = count(r.denominator);
  const missing = count(r.missing);
  const completeness = count(r.completeness);
  if (
    observed === null ||
    denominator === null ||
    missing === null ||
    completeness === null ||
    denominator === 0 ||
    observed + missing !== denominator ||
    completeness > 1
  ) {
    return { kind, status: 'NOT_COLLECTED' };
  }
  return { kind, status: 'COLLECTED', observed, denominator, missing, completeness };
}

/** Always one entry per kind, in backend order; absent kinds are NOT_COLLECTED. */
export function toProgrammeReport(data: unknown): ProgrammeReport {
  const d = asRow(data);
  const rows = Array.isArray(d.measures) ? d.measures.slice(0, PROGRAMME_MEASURE_KINDS.length * 2) : [];
  const byKind = new Map<ProgrammeMeasureKind, ProgrammeMeasure>();
  for (const row of rows) {
    const m = toProgrammeMeasure(row);
    if (m && !byKind.has(m.kind)) byKind.set(m.kind, m);
  }
  return {
    inventoryId: str(d.inventoryId),
    generatedAt: str(d.generatedAt),
    measures: PROGRAMME_MEASURE_KINDS.map(
      (kind) => byKind.get(kind) ?? { kind, status: 'NOT_COLLECTED' as const },
    ),
  };
}

function isoOrNull(v: unknown): string | null {
  if (typeof v === 'string') return v;
  return v instanceof Date ? v.toISOString() : null;
}

export function toEventInventory(data: unknown): EventInventory | null {
  const r = asRow(data);
  const id = str(r.id);
  if (!id) return null;
  return {
    id,
    purpose: str(r.purpose),
    measure_kinds: Array.isArray(r.measure_kinds) ? r.measure_kinds.filter(isKind) : [],
    denominator_rule: str(r.denominator_rule),
    nonresponse_rule: str(r.nonresponse_rule),
    retention_rule: str(r.retention_rule),
    approved_at: isoOrNull(r.approved_at),
    effective_from: isoOrNull(r.effective_from),
    effective_to: isoOrNull(r.effective_to),
    kill_switch: r.kill_switch === true,
  };
}

function idempotent(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

// ---- Calls ----

/** GET /mentorship/programme-report (connected-only; never cached). */
export async function getProgrammeReport(): Promise<ProgrammeReport> {
  const { data } = await backendApi.get<unknown>('/mentorship/programme-report');
  return toProgrammeReport(data);
}

/** POST /mentorship/event-inventories (approve an inventory). */
export async function createEventInventory(
  input: EventInventoryInput,
  intentId: string,
): Promise<EventInventory> {
  const body: Row = { ...input, intent_id: intentId };
  if (!input.effective_to) delete body.effective_to;
  const { data } = await backendApi.post<unknown>('/mentorship/event-inventories', body, idempotent(intentId));
  const row = toEventInventory(data);
  if (!row) throw new Error('Inventory response was not recognised.');
  return row;
}

/** POST /mentorship/event-inventories/{id}/kill (kill switch). */
export async function killEventInventory(
  inventoryId: string,
  intentId: string,
): Promise<EventInventoryKill> {
  const { data } = await backendApi.post<unknown>(
    `/mentorship/event-inventories/${encodeURIComponent(inventoryId)}/kill`,
    { intent_id: intentId },
    idempotent(intentId),
  );
  const r = asRow(data);
  return { id: str(r.id) ?? inventoryId, kill_switch: r.kill_switch === true };
}
