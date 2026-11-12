import { useCallback, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  searchTenantIsolationAudit,
  type AuditSearchFilters,
  type AuditSnapshot,
} from '@/lib/api/tenant-isolation-audit';
import { asTenantIsolationError, type TenantIsolationError } from '@/lib/api/tenant-isolation-errors';
import { exportAuditSnapshot } from '@/lib/tenant-isolation/audit-snapshot-export';

/**
 * Feature 37 US-37.1: one audit-search screen's state. Filters are kept
 * across errors (only an explicit "Clear" resets them). Paging is keyset:
 * a stack of opaque cursors, page 0 has none. Rows keep their server id as
 * React key, so identity is stable across pages and refetches.
 */
export type AuditSearchScope = 'school' | 'operator';

export type ExportState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; snapshot: AuditSnapshot }
  | { status: 'error'; error: TenantIsolationError };

const PAGE_SIZE = 25;

function newIntentId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

export function useTenantIsolationAuditSearch(scope: AuditSearchScope) {
  const [draft, setDraft] = useState<AuditSearchFilters>({});
  const [applied, setApplied] = useState<AuditSearchFilters>({});
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [exportState, setExportState] = useState<ExportState>({ status: 'idle' });
  const intentRef = useRef<string | null>(null);
  const pageIndex = cursors.length - 1;
  const cursor = cursors[pageIndex];

  const query = useQuery({
    queryKey: ['tenant-isolation-audit-search', scope, applied, cursor],
    queryFn: () => searchTenantIsolationAudit(applied, { cursor, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // New filters mean a new export intent: reusing an intent id with a
  // different body is refused by the backend, so every retry would fail.
  const apply = useCallback(() => {
    intentRef.current = null;
    setApplied({ ...draft });
    setCursors([null]);
  }, [draft]);

  const clear = useCallback(() => {
    intentRef.current = null;
    setDraft({});
    setApplied({});
    setCursors([null]);
  }, []);

  const next = useCallback(() => {
    const nextCursor = query.data?.meta.nextCursor;
    if (query.data?.meta.hasMore && nextCursor) setCursors((stack) => [...stack, nextCursor]);
  }, [query.data]);

  const previous = useCallback(() => {
    setCursors((stack) => (stack.length > 1 ? stack.slice(0, -1) : stack));
  }, []);

  /** CURSOR_INVALID / generic retry: same filters, back to page one. */
  const restart = useCallback(() => {
    setCursors([null]);
    void query.refetch();
  }, [query]);

  /**
   * `restart` true creates a NEW snapshot (after PAGE.SNAPSHOT.EXPIRED the old
   * intent would return the same expired snapshot); otherwise a retry of the
   * same click reuses its intent id so the backend returns the same snapshot.
   */
  const runExport = useCallback(
    async (restartSnapshot: boolean) => {
      if (restartSnapshot || !intentRef.current) intentRef.current = newIntentId();
      setExportState({ status: 'running' });
      try {
        const snapshot = await exportAuditSnapshot(
          applied,
          intentRef.current,
          scope === 'operator' ? 'control-plane-audit' : 'school-audit',
        );
        intentRef.current = null;
        setExportState({ status: 'done', snapshot });
      } catch (error) {
        setExportState({ status: 'error', error: asTenantIsolationError(error) });
      }
    },
    [applied, scope],
  );

  return {
    draft,
    setDraft,
    applied,
    apply,
    clear,
    page: query.data ?? null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error ? asTenantIsolationError(query.error) : null,
    pageIndex,
    next,
    previous,
    restart,
    exportState,
    exportSnapshot: () => runExport(false),
    restartExport: () => runExport(true),
  };
}
