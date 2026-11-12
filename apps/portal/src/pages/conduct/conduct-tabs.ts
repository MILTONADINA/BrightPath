/**
 * Case-detail tabs (feature 60 Screen Requirements): investigation, evidence,
 * hearing, finding, outcome, execution, appeal and restoration are separate
 * tabs, each with its own versioned record kind. `partition` is the purpose
 * grant the tab's content falls under; a tab whose partition is not granted
 * renders a locked row (presentation only - the backend still enforces).
 */
import type {
  ConductFactKind,
  ConductPartition,
} from '@/lib/api/disciplinary/conduct';

export type ConductTabId =
  | 'investigation'
  | 'evidence'
  | 'hearing'
  | 'finding'
  | 'outcome'
  | 'execution'
  | 'appeal'
  | 'restoration';

export interface ConductTabDef {
  id: ConductTabId;
  label: string;
  /** Versioned case-fact kind read by the tab; null when the tab has its own view. */
  factKind: ConductFactKind | null;
  /** Purpose partition needed to show the tab; null when role-gated only. */
  partition: ConductPartition | null;
}

export const CONDUCT_TABS: readonly ConductTabDef[] = [
  { id: 'investigation', label: 'Investigation', factKind: 'investigation', partition: 'allegation' },
  { id: 'evidence', label: 'Evidence', factKind: 'evidence_disclosure', partition: 'protected_evidence' },
  { id: 'hearing', label: 'Hearing', factKind: null, partition: null },
  { id: 'finding', label: 'Finding', factKind: 'finding', partition: 'allegation' },
  { id: 'outcome', label: 'Outcome', factKind: 'sanction', partition: 'outcome' },
  { id: 'execution', label: 'Execution', factKind: null, partition: 'outcome' },
  { id: 'appeal', label: 'Appeal', factKind: 'appeal', partition: 'appeal' },
  { id: 'restoration', label: 'Restoration', factKind: 'restoration', partition: 'appeal' },
];

/**
 * Deny by default: a partitioned tab is open only when the backend named its
 * partition as granted. Unknown grants (no allegation read) lock it.
 */
export function isTabGranted(
  tab: ConductTabDef,
  granted: readonly ConductPartition[] | null,
): boolean {
  if (tab.partition === null) return true;
  return granted !== null && granted.includes(tab.partition);
}
