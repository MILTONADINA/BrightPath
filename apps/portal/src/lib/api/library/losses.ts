import { backendApi } from '@/lib/backend-api';
import { decodeLibraryRecord, intentHeaders, textOrNull } from './library-request';

/**
 * FR-006 Loss and damage view (US-23.7 / FR-018). Bodies follow RecordLossDto,
 * ReviewLossDto and CorrectLossDto; each answer is one append-only
 * library_loss_facts row. A loss is only ever an explicit recording: nothing in
 * this module reads a due date or derives "lost" from overdue status.
 *
 * OPEN QUESTION (FR-006): there is no GET route for loss records, so the view
 * shows only the facts returned to this screen in this session.
 */
export type LibraryLossKind = 'lost' | 'damaged';
export type LibraryLossDecision = 'confirmed' | 'dismissed';

export interface LibraryLossFact {
  id: string;
  loss_id: string;
  version: number;
  event: string;
  kind: string;
  decision: string | null;
  copy_id: string;
  note: string | null;
  reason: string | null;
  supersedes_version: number | null;
  created_at: string | null;
}

export function toLossFact(r: Record<string, unknown>): LibraryLossFact {
  return {
    id: String(r.id ?? ''),
    loss_id: String(r.loss_id ?? ''),
    version: Number(r.version ?? 0),
    event: String(r.event ?? ''),
    kind: String(r.kind ?? ''),
    decision: textOrNull(r.decision),
    copy_id: String(r.copy_id ?? ''),
    note: textOrNull(r.note),
    reason: textOrNull(r.reason),
    supersedes_version: typeof r.supersedes_version === 'number' ? r.supersedes_version : null,
    created_at: textOrNull(r.created_at),
  };
}

export interface RecordLossInput {
  copy_id: string;
  kind: LibraryLossKind;
  expected_version: number;
  loan_id?: string;
  note?: string;
}

/** POST /library/losses. */
export async function recordLibraryLoss(input: RecordLossInput, intentId: string): Promise<LibraryLossFact> {
  const body: Record<string, unknown> = {
    copy_id: input.copy_id,
    kind: input.kind,
    expected_version: input.expected_version,
    intent_id: intentId,
  };
  if (input.loan_id) body.loan_id = input.loan_id;
  if (input.note) body.note = input.note;
  const { data } = await backendApi.post('/library/losses', body, intentHeaders(intentId));
  return toLossFact(decodeLibraryRecord(data));
}

/** POST /library/losses/:id/review by a reviewer who is not the recorder. */
export async function reviewLibraryLoss(
  lossId: string,
  decision: LibraryLossDecision,
  intentId: string,
): Promise<LibraryLossFact> {
  const { data } = await backendApi.post(
    `/library/losses/${encodeURIComponent(lossId)}/review`,
    { decision, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toLossFact(decodeLibraryRecord(data));
}

export interface CorrectLossInput {
  base_version: number;
  kind: LibraryLossKind;
  reason: string;
}

/** POST /library/losses/:id/corrections; appends a superseding version. */
export async function correctLibraryLoss(
  lossId: string,
  input: CorrectLossInput,
  intentId: string,
): Promise<LibraryLossFact> {
  const { data } = await backendApi.post(
    `/library/losses/${encodeURIComponent(lossId)}/corrections`,
    { ...input, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toLossFact(decodeLibraryRecord(data));
}

export function lossKindLabel(kind: string): string {
  if (kind === 'lost') return 'Lost';
  if (kind === 'damaged') return 'Damaged';
  return 'Not recorded';
}

export type LossRecordState = 'pending_review' | 'confirmed' | 'dismissed' | 'corrected' | 'unknown';

/** The state of one loss record from its latest fact, never from a date. */
export function lossRecordState(latest: LibraryLossFact): LossRecordState {
  if (latest.event === 'recorded') return 'pending_review';
  if (latest.event === 'corrected') return 'corrected';
  if (latest.event === 'reviewed') {
    if (latest.decision === 'confirmed') return 'confirmed';
    if (latest.decision === 'dismissed') return 'dismissed';
  }
  return 'unknown';
}

export function lossStateLabel(state: LossRecordState): string {
  switch (state) {
    case 'pending_review':
      return 'Waiting for review';
    case 'confirmed':
      return 'Reviewed: confirmed';
    case 'dismissed':
      return 'Reviewed: dismissed';
    case 'corrected':
      return 'Corrected';
    default:
      return 'State not recognised';
  }
}

/** Groups facts by loss record, newest version first within each record. */
export function groupLossFacts(facts: LibraryLossFact[]): Array<{ lossId: string; facts: LibraryLossFact[] }> {
  const groups = new Map<string, LibraryLossFact[]>();
  for (const fact of facts) {
    const list = groups.get(fact.loss_id) ?? [];
    if (!list.some((f) => f.version === fact.version)) list.push(fact);
    groups.set(fact.loss_id, list);
  }
  return [...groups.entries()].map(([lossId, list]) => ({
    lossId,
    facts: [...list].sort((a, b) => b.version - a.version),
  }));
}
