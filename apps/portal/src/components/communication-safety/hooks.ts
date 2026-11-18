/**
 * features/feature-09. Small hooks shared by the communication-safety screens:
 * online state, a stable intent id per user intent, and the capability set.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  type CommCapability,
  fetchCommCapabilities,
  newIntentId,
} from '@/lib/api/comm-safety';

/** True while the browser reports a network connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/**
 * One intent id per user intent. The same id is reused when the user retries
 * the same submission (so the backend deduplicates it); call `renew` after a
 * success or when the user changes the input, to start a new intent.
 */
export function useIntent(): { intentId: string; renew: () => void } {
  const ref = useRef<string>(newIntentId());
  const [, force] = useState(0);
  const renew = useCallback(() => {
    ref.current = newIntentId();
    force((n) => n + 1);
  }, []);
  return { intentId: ref.current, renew };
}

export interface CommCapabilityState {
  has: (capability: CommCapability) => boolean;
  isLoading: boolean;
  organizationId: string | null;
}

/**
 * The caller's communication capabilities for the current school. Empty (deny)
 * while loading, on failure, or without a school, so controls stay absent.
 */
export function useCommCapabilities(): CommCapabilityState {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const query = useQuery({
    queryKey: ['comm-capabilities', organizationId],
    queryFn: () => fetchCommCapabilities(organizationId),
    enabled: !!organizationId,
    staleTime: 60_000,
  });
  const set = query.data;
  return {
    has: (capability) => !!set && set.has(capability),
    isLoading: !!organizationId && query.isLoading,
    organizationId,
  };
}
