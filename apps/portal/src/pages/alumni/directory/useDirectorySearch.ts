// Feature 45 directory search state (FR-001, FR-003, FR-004; US-45.1..US-45.3).
//
// - Plain React state only: no react-query cache, no localStorage, no
//   IndexedDB. Directory data lives in memory for the visible screen and is
//   dropped on offline, denial, staleness and unmount (no offline cache is
//   approved; FR-003 withdrawal must apply on the next read).
// - Rows and count come from two server reads under one disclosure policy.
//   The screen never derives a count from rows; when the two answers
//   disagree the result is indeterminate and nothing is shown.
// - No background refresh (UX: low bandwidth). A result older than
//   DIRECTORY_STALE_AFTER_MS, or one that survived a reconnect, becomes
//   stale: rows are hidden until the user refreshes.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  countDirectory,
  searchDirectory,
  type AlumniDirectoryEntry,
  type AlumniDirectoryFilters,
  type AlumniDirectoryPage,
  type AlumniDirectoryCount,
} from '@/lib/api/alumni-directory';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyDirectoryError,
  isDirectoryAbort,
  type DirectoryError,
} from './directory-errors';

/** Client presentation bound, not a cache policy (open question in notes). */
export const DIRECTORY_STALE_AFTER_MS = 5 * 60_000;

export type DirectoryView =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'denied' }
  | { status: 'error'; error: DirectoryError }
  | { status: 'indeterminate' }
  | { status: 'empty' }
  | { status: 'stale' }
  | {
      status: 'results';
      rows: AlumniDirectoryEntry[];
      count: number;
      nextCursor: string | null;
      loadingMore: boolean;
      moreError: DirectoryError | null;
    };

/**
 * One decision for rows and count (FR-004). Returns null when the two server
 * answers cannot both be true, which the screen shows as indeterminate.
 */
export function combineDirectoryAnswers(
  page: AlumniDirectoryPage,
  count: AlumniDirectoryCount,
): DirectoryView | null {
  if (page.disclosed !== count.disclosed) return null;
  if (!page.disclosed) return { status: 'empty' };
  if (count.count === null || count.count < page.data.length) return null;
  if (page.data.length === 0) return { status: 'empty' };
  return {
    status: 'results',
    rows: page.data,
    count: count.count,
    nextCursor: page.nextCursor,
    loadingMore: false,
    moreError: null,
  };
}

function failureView(reasons: unknown[]): DirectoryView {
  const errors = reasons.map(classifyDirectoryError);
  // Denial wins: a capability or release refusal on either read shows no data.
  if (errors.some((e) => e.kind === 'denied')) return { status: 'denied' };
  if (errors.some((e) => e.kind === 'indeterminate')) return { status: 'indeterminate' };
  return { status: 'error', error: errors[0] ?? { kind: 'unknown', code: null } };
}

export interface DirectorySearch {
  view: DirectoryView;
  online: boolean;
  run: (filters: AlumniDirectoryFilters) => void;
  refresh: () => void;
  loadMore: () => void;
}

export function useDirectorySearch(initial: AlumniDirectoryFilters = {}): DirectorySearch {
  const online = useOnlineStatus();
  const [view, setView] = useState<DirectoryView>({ status: 'idle' });
  const filtersRef = useRef<AlumniDirectoryFilters>(initial);
  const seq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const loadedAt = useRef<number | null>(null);
  const wasOffline = useRef(!online);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const run = useCallback(
    (filters: AlumniDirectoryFilters) => {
      filtersRef.current = filters;
      cancel();
      const id = ++seq.current;
      if (!navigator.onLine) {
        loadedAt.current = null;
        setView({ status: 'offline' });
        return;
      }
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      loadedAt.current = null;
      setView({ status: 'loading' });
      const params = { purpose: 'DIRECTORY' as const, filters };
      void Promise.allSettled([
        searchDirectory({ ...params }, ctrl.signal),
        countDirectory(params, ctrl.signal),
      ]).then(([page, count]) => {
        if (id !== seq.current) return;
        const rejected = [page, count].filter(
          (r): r is PromiseRejectedResult => r.status === 'rejected',
        );
        if (rejected.some((r) => isDirectoryAbort(r.reason))) return;
        if (rejected.length > 0 || page.status !== 'fulfilled' || count.status !== 'fulfilled') {
          setView(failureView(rejected.map((r) => r.reason)));
          return;
        }
        const next = combineDirectoryAnswers(page.value, count.value);
        loadedAt.current = Date.now();
        setView(next ?? { status: 'indeterminate' });
      });
    },
    [cancel],
  );

  const refresh = useCallback(() => run(filtersRef.current), [run]);

  const viewRef = useRef<DirectoryView>(view);
  viewRef.current = view;

  const loadMore = useCallback(() => {
    const current = viewRef.current;
    if (current.status !== 'results' || !current.nextCursor || current.loadingMore) return;
    if (!navigator.onLine) return;
    const id = seq.current;
    const after = current.nextCursor;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setView({ ...current, loadingMore: true, moreError: null });
    searchDirectory({ purpose: 'DIRECTORY', filters: filtersRef.current, after }, ctrl.signal)
      .then((page) => {
        if (id !== seq.current) return;
        setView((v) => {
          if (v.status !== 'results') return v;
          // A suppressed continuation means the policy now denies: show nothing.
          if (!page.disclosed) return { status: 'empty' };
          return {
            ...v,
            rows: [...v.rows, ...page.data],
            nextCursor: page.nextCursor,
            loadingMore: false,
            moreError: null,
          };
        });
      })
      .catch((e: unknown) => {
        if (id !== seq.current || isDirectoryAbort(e)) return;
        const error = classifyDirectoryError(e);
        if (error.kind === 'denied' || error.kind === 'indeterminate') {
          setView(failureView([e]));
          return;
        }
        setView((v) => (v.status === 'results' ? { ...v, loadingMore: false, moreError: error } : v));
      });
  }, []);

  // Offline: drop everything on screen; a reconnect never refetches on its own.
  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      cancel();
      seq.current += 1;
      loadedAt.current = null;
      setView({ status: 'offline' });
    } else if (wasOffline.current) {
      wasOffline.current = false;
      setView((v) => (v.status === 'offline' ? { status: 'stale' } : v));
    }
  }, [online, cancel]);

  // Stale: results older than the bound are hidden until refreshed.
  useEffect(() => {
    if (view.status !== 'results' || loadedAt.current === null) return undefined;
    const remaining = DIRECTORY_STALE_AFTER_MS - (Date.now() - loadedAt.current);
    const timer = window.setTimeout(
      () => setView((v) => (v.status === 'results' ? { status: 'stale' } : v)),
      Math.max(0, remaining),
    );
    return () => window.clearTimeout(timer);
  }, [view.status]);

  useEffect(() => () => cancel(), [cancel]);

  return { view, online, run, refresh, loadMore };
}
