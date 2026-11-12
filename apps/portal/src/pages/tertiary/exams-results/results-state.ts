/**
 * US-87.10 screen state. The backend has no marks list read yet, so the screen
 * tracks only marks entered or addressed by id in this session, plus the
 * receipts the backend returned for them. Publication readiness is derived
 * from those receipts; the backend still refuses anything not moderated.
 */
import type {
  TertiaryExamMarkEntry,
  TertiaryExamResultApproval,
  TertiaryExamResultDecision,
  TertiaryExamResultVersion,
} from '@/lib/api/tertiary-exams-results';

export interface ResultsRow {
  markId: string;
  entry: TertiaryExamMarkEntry | null;
  moderation: TertiaryExamResultApproval | null;
  board: TertiaryExamResultApproval | null;
  /** Newest published result version for this row, if any. */
  published: TertiaryExamResultVersion | null;
  corrections: TertiaryExamResultVersion[];
  decisions: TertiaryExamResultDecision[];
}

export interface ResultsState {
  rows: ResultsRow[];
  /** Set when the backend answered POLICY.MISSING for grading. */
  policyMissing: boolean;
}

export type ResultsAction =
  | { type: 'entered'; entry: TertiaryExamMarkEntry }
  | { type: 'addressed'; markId: string }
  | { type: 'moderated'; markId: string; approval: TertiaryExamResultApproval }
  | { type: 'board'; markId: string; approval: TertiaryExamResultApproval }
  | { type: 'published'; markId: string; version: TertiaryExamResultVersion }
  | { type: 'corrected'; markId: string; version: TertiaryExamResultVersion }
  | { type: 'decided'; markId: string; decision: TertiaryExamResultDecision }
  | { type: 'policy_missing' };

export const initialResultsState: ResultsState = { rows: [], policyMissing: false };

function emptyRow(markId: string): ResultsRow {
  return {
    markId,
    entry: null,
    moderation: null,
    board: null,
    published: null,
    corrections: [],
    decisions: [],
  };
}

function upsert(state: ResultsState, markId: string, patch: (row: ResultsRow) => ResultsRow) {
  const found = state.rows.some((r) => r.markId === markId);
  const rows = found
    ? state.rows.map((r) => (r.markId === markId ? patch(r) : r))
    : [...state.rows, patch(emptyRow(markId))];
  return { ...state, rows };
}

export function resultsReducer(state: ResultsState, action: ResultsAction): ResultsState {
  switch (action.type) {
    case 'entered':
      return upsert(state, action.entry.id, (r) => ({ ...r, entry: action.entry }));
    case 'addressed':
      return upsert(state, action.markId, (r) => r);
    case 'moderated':
      return upsert(state, action.markId, (r) => ({ ...r, moderation: action.approval }));
    case 'board':
      return upsert(state, action.markId, (r) => ({ ...r, board: action.approval }));
    case 'published':
      return upsert(state, action.markId, (r) => ({ ...r, published: action.version }));
    case 'corrected':
      return upsert(state, action.markId, (r) => ({
        ...r,
        corrections: [...r.corrections, action.version],
        published: action.version,
      }));
    case 'decided':
      return upsert(state, action.markId, (r) => ({ ...r, decisions: [...r.decisions, action.decision] }));
    case 'policy_missing':
      return { ...state, policyMissing: true };
    default:
      return state;
  }
}

export type PublishBlock =
  | 'POLICY_MISSING'
  | 'NOT_MODERATED'
  | 'NO_BOARD_APPROVAL'
  | 'ALREADY_PUBLISHED'
  | null;

/** Publish is disabled until moderated and board-approved, or when policy is missing. */
export function publishBlock(row: ResultsRow, policyMissing: boolean): PublishBlock {
  if (policyMissing) return 'POLICY_MISSING';
  if (row.published) return 'ALREADY_PUBLISHED';
  if (!row.moderation) return 'NOT_MODERATED';
  if (!row.board) return 'NO_BOARD_APPROVAL';
  return null;
}

export const PUBLISH_BLOCK_TEXT: Record<Exclude<PublishBlock, null>, string> = {
  POLICY_MISSING: 'Publishing is unavailable: no grading policy is configured.',
  NOT_MODERATED: 'Publishing is unavailable until this mark is moderated.',
  NO_BOARD_APPROVAL: 'Publishing is unavailable until the board approves this mark.',
  ALREADY_PUBLISHED: 'Already published. Use a correction to supersede it.',
};

export type ModerationStatus = 'unmoderated' | 'moderated' | 'board_approved' | 'published';

export function moderationStatus(row: ResultsRow): ModerationStatus {
  if (row.published) return 'published';
  if (row.board) return 'board_approved';
  if (row.moderation) return 'moderated';
  return 'unmoderated';
}

export const MODERATION_STATUS_LABEL: Record<ModerationStatus, string> = {
  unmoderated: 'Not moderated',
  moderated: 'Moderated, awaiting board',
  board_approved: 'Board approved',
  published: 'Published',
};

const MARK_PATTERN = /^(100(\.0{1,2})?|[0-9]{1,2}(\.[0-9]{1,2})?)$/;

/** Mirrors EnterResultMarkDto; the backend remains authoritative. */
export function isValidMark(value: string): boolean {
  return MARK_PATTERN.test(value.trim());
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}
