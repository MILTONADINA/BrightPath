/**
 * Export state and one-shot download (FR-020). The snapshot is turned into a
 * file only when the user asks, the object URL is released at once, and the
 * bytes are never written to browser storage or a cache (FR-006).
 */
import type { ExportRecord, ExportSnapshot } from '@/lib/api/financial/finance-adjustments/types';
import type { StatusTone } from './components/AdjustmentsStatus';

export type ExportViewState = 'ready' | 'expired' | 'revoked' | 'unknown';

/**
 * The server state is authoritative. A ready export whose download time has
 * passed is shown as expired; the server also refuses it.
 */
export function exportViewState(record: ExportRecord, nowMs: number): ExportViewState {
  if (record.state === 'revoked') return 'revoked';
  if (record.state === 'expired') return 'expired';
  if (record.state !== 'ready') return 'unknown';
  const expires = Date.parse(record.download_expires_at);
  if (Number.isNaN(expires) || expires <= nowMs) return 'expired';
  return 'ready';
}

export const EXPORT_STATE_VIEW: Readonly<Record<ExportViewState, { tone: StatusTone; label: string }>> = {
  ready: { tone: 'done', label: 'Ready to download' },
  expired: { tone: 'stopped', label: 'Download time has passed' },
  revoked: { tone: 'stopped', label: 'Revoked' },
  unknown: { tone: 'unknown', label: 'Unrecognised state' },
};

/** Save the snapshot as a JSON file. Returns false when the browser cannot. */
export function saveSnapshotFile(snapshot: ExportSnapshot): boolean {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `finance-export-${snapshot.id}.json`;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
  return true;
}
