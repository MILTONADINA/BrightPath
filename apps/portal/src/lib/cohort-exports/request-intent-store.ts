import { useSyncExternalStore } from 'react';
import type { CohortExportPurpose } from './types';

/**
 * FR-008 entry-point bridge. A record or report screen asks for a server export by
 * opening the request dialog through this store instead of building a file from the
 * rows it has loaded. The store holds only the prefill (no rows, no identifiers beyond
 * the allow-listed filter values the screen already shows), and only in memory.
 */

export interface CohortExportRequestPrefill {
  /** Where the request came from, for the dialog title (e.g. "Students"). */
  source: string;
  /** Allow-listed backend filters for the purpose; unknown keys are refused server-side. */
  filters: Record<string, string>;
  /** Optional preselected purpose; the user still confirms it. */
  purpose?: CohortExportPurpose;
}

type Listener = () => void;

let current: CohortExportRequestPrefill | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const l of listeners) l();
}

export function openCohortExportRequest(prefill: CohortExportRequestPrefill): void {
  current = { ...prefill, filters: { ...prefill.filters } };
  emit();
}

export function closeCohortExportRequest(): void {
  current = null;
  emit();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): CohortExportRequestPrefill | null {
  return current;
}

export function useCohortExportRequestPrefill(): CohortExportRequestPrefill | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
