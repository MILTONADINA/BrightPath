/**
 * Keyset-paged leave list (limit <= 100) with load states that keep an error
 * distinct from an empty list, and a disabled or denied operation distinct
 * from both. Connected-only: nothing is cached or stored on the device.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  classifyLeaveError,
  listLeaveRequests,
  LEAVE_PAGE_DEFAULT,
  type LeaveRequestView,
} from '@/lib/api/work-leave/leave';

export type LeaveListStatus = 'loading' | 'ready' | 'error' | 'disabled' | 'denied';

function statusFor(error: unknown): LeaveListStatus {
  const kind = classifyLeaveError(error);
  if (kind === 'disabled') return 'disabled';
  if (kind === 'denied' || kind === 'not_found') return 'denied';
  return 'error';
}

export function useLeaveList(scope: 'self' | 'managed', enabled: boolean) {
  const [status, setStatus] = useState<LeaveListStatus>('loading');
  const [items, setItems] = useState<LeaveRequestView[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const generation = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++generation.current;
    setStatus('loading');
    try {
      const page = await listLeaveRequests(scope, { limit: LEAVE_PAGE_DEFAULT });
      if (mine !== generation.current) return;
      setItems(page.items);
      setNextCursor(page.next_cursor);
      setStatus('ready');
    } catch (error) {
      if (mine !== generation.current) return;
      setItems([]);
      setNextCursor(null);
      setStatus(statusFor(error));
    }
  }, [scope]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    const mine = generation.current;
    setLoadingMore(true);
    try {
      const page = await listLeaveRequests(scope, { limit: LEAVE_PAGE_DEFAULT, cursor: nextCursor });
      if (mine !== generation.current) return;
      setItems((prev) => [...prev, ...page.items.filter((row) => !prev.some((p) => p.id === row.id))]);
      setNextCursor(page.next_cursor);
    } catch (error) {
      if (mine === generation.current) setStatus(statusFor(error));
    } finally {
      setLoadingMore(false);
    }
  }, [scope, nextCursor, loadingMore]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { status, items, nextCursor, loadingMore, reload, loadMore };
}
