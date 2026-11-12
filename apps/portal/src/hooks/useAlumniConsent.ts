/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) — staff consent record reads for one
 * alumnus (US-50.2, FR-011, FR-012, FR-013).
 *
 * Read-only by construction: there is no mutation here because staff cannot
 * toggle an alumnus's grants, and the directory administration transitions
 * stay hidden until the backend exposes the capability (deny by default,
 * OWNER-GRANT-001 undecided).
 *
 * Online-only (spec: Security, Privacy & Offline): while offline no request is
 * made, and `gcTime: 0` drops the cached record as soon as the view unmounts,
 * so nothing about the alumnus outlives the open view. Nothing is persisted.
 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyAlumniConsentError,
  fetchAlumniAwards,
  fetchAlumniConsentHistory,
  fetchAlumniConsentStaffRecord,
  fetchAlumniGrantStates,
  type AlumniConsentAward,
  type AlumniConsentGrantStates,
  type AlumniConsentHistory,
  type AlumniConsentStaffRecord,
} from '@/lib/api/alumni-consent';

export interface AlumniConsentQueries {
  online: boolean;
  record: UseQueryResult<AlumniConsentStaffRecord>;
  grantStates: UseQueryResult<AlumniConsentGrantStates>;
  history: UseQueryResult<AlumniConsentHistory>;
  awards: UseQueryResult<AlumniConsentAward[]>;
}

/** A denial or a disabled operation is final; only a transport/server error retries once. */
function retryOnce(failureCount: number, error: unknown): boolean {
  return classifyAlumniConsentError(error) === 'error' && failureCount < 1;
}

export function useAlumniConsent(alumniId: string | null): AlumniConsentQueries {
  const { profile } = useAuth();
  const online = useOnlineStatus();
  const tenantId = profile?.tenant_id ?? null;
  const enabled = !!alumniId && !!tenantId && online;
  const base = ['alumni-consent', tenantId, alumniId] as const;
  const shared = {
    enabled,
    retry: retryOnce,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  } as const;

  const record = useQuery({
    ...shared,
    queryKey: [...base, 'record'],
    queryFn: () => fetchAlumniConsentStaffRecord(alumniId as string),
  });
  const grantStates = useQuery({
    ...shared,
    queryKey: [...base, 'grant-states'],
    queryFn: () => fetchAlumniGrantStates(alumniId as string),
  });
  const history = useQuery({
    ...shared,
    queryKey: [...base, 'history'],
    queryFn: () => fetchAlumniConsentHistory(alumniId as string),
  });
  const awards = useQuery({
    ...shared,
    queryKey: [...base, 'awards'],
    queryFn: () => fetchAlumniAwards(alumniId as string),
  });

  return { online, record, grantStates, history, awards };
}
