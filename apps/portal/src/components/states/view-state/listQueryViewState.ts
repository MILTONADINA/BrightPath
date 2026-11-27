/**
 * Feature 41 FR-005 / FR-006: adapt a react-query list read to one view state.
 *
 * Screens hand over what their query knows (requested, pending, error, items,
 * completeness). The mapping is the shared viewStateForListQuery, so:
 * - a failed read is `error` with re-read (or its registered side state),
 *   never `empty`;
 * - a success without completeness proof is `error`, never `empty`;
 * - a failure is classified by its registered `code` only. The message text
 *   and HTTP status are never read.
 */
import { codeFromPlatformBody } from '@/components/navigation/capability-projection/responseFromError';
import type { UxOutcome } from './outcomeFromCode';
import { viewStateForListQuery } from './viewStateFromList';

/** The registered code of a failed backendApi (axios) read, or null. */
export function readFailureCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const response = (error as { response?: unknown }).response;
  if (typeof response !== 'object' || response === null) return null;
  return codeFromPlatformBody((response as { data?: unknown }).data) ?? null;
}

export interface ListQueryInput {
  /** False while the view has not issued its read (e.g. no id yet). */
  requested: boolean;
  /** True while the read is in flight and nothing has settled. */
  pending: boolean;
  /** The query's error, if the read failed (null/undefined otherwise). */
  error: unknown;
  /** The settled items; absence is never read as zero. */
  items: readonly unknown[] | null | undefined;
  /**
   * Whether the read proved it returned the whole requested scope. Pass
   * null/undefined when the response gave no proof: that renders `error`.
   */
  complete: boolean | null | undefined;
}

export function listQueryViewState(input: ListQueryInput): UxOutcome {
  const settledWithError = input.error !== null && input.error !== undefined;
  if (!input.requested || (input.pending && !settledWithError)) {
    return viewStateForListQuery({ requested: input.requested, pending: true }, null);
  }
  if (settledWithError) {
    return viewStateForListQuery(
      { requested: true, pending: false },
      { ok: false, code: readFailureCode(input.error) },
    );
  }
  return viewStateForListQuery(
    { requested: true, pending: false },
    {
      ok: true,
      itemCount: Array.isArray(input.items) ? input.items.length : null,
      completeness: typeof input.complete === 'boolean' ? { complete: input.complete } : null,
    },
  );
}
