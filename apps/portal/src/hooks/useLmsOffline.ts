/**
 * Feature 69 release-1 offline state (FR-001, US-69.1; LB-18).
 *
 * FIRST_SCHOOL_PORTAL_V1 is online-only: this hook reports connectivity and
 * nothing else. It never reads or writes IndexedDB, localStorage,
 * sessionStorage, the Cache API or a service worker, and it starts no queue
 * or replay when the connection returns. Unsaved form text lives only in the
 * owning component's memory.
 */
import { useEffect, useRef, useState } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

/** What the release-1 portal stores on the device for LMS: nothing. */
export const LMS_OFFLINE_RELEASE1 = {
  storesBusinessData: false,
  queuesWrites: false,
  preloadAvailable: false,
} as const;

export type LmsConnectivityChange = 'went_offline' | 'came_online' | null;

export interface LmsOfflineState {
  isOffline: boolean;
  /** The most recent connectivity transition seen by this mount, if any. */
  lastChange: LmsConnectivityChange;
}

export function useLmsOffline(): LmsOfflineState {
  const isOnline = useOnlineStatus();
  const previous = useRef(isOnline);
  const [lastChange, setLastChange] = useState<LmsConnectivityChange>(null);

  useEffect(() => {
    if (previous.current === isOnline) return;
    previous.current = isOnline;
    setLastChange(isOnline ? 'came_online' : 'went_offline');
  }, [isOnline]);

  return { isOffline: !isOnline, lastChange };
}
