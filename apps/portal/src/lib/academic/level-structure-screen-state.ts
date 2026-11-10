/**
 * Screen-state model for the level-structure view (feature-24 FR-007, US-24.1).
 * Pure and framework-free so the state rules are unit-testable. Every state the
 * spec requires for this view resolves here: loading, offline, denied, error,
 * empty and ready. Conflict (in-use change) belongs to the supersede form.
 */

export interface LevelStructureSummary {
  id: string;
  organization_id: string;
  institution_type: string;
  version: number;
  effective_from: string;
  effective_to?: string | null;
  supersedes_id: string | null;
  is_legacy: boolean;
}

export type LevelScreenState = 'loading' | 'offline' | 'denied' | 'error' | 'empty' | 'ready';

export interface LevelScreenInput {
  loading: boolean;
  online: boolean;
  httpStatus?: number;
  failed: boolean;
  count: number;
}

/** Order matters: an offline screen never waits on a read that cannot finish, and never shows stale data as ready. */
export function levelScreenState(input: LevelScreenInput): LevelScreenState {
  if (!input.online) return 'offline';
  if (input.loading) return 'loading';
  if (input.httpStatus === 401 || input.httpStatus === 403) return 'denied';
  if (input.failed) return 'error';
  if (input.count === 0) return 'empty';
  return 'ready';
}

/** Plain-language version line: the version, its start date and what it replaced. */
export function versionLine(row: LevelStructureSummary): string {
  const end = row.effective_to ? `, until ${row.effective_to}` : ', current';
  const legacy = row.is_legacy ? ' (migrated from the earlier flat list)' : '';
  return `Version ${row.version} from ${row.effective_from}${end}${legacy}`;
}
