/**
 * School (organization leaf) scope and failure-to-state mapping for the
 * feature-49 international screens. The server re-checks the scope on every
 * request (resolveAlumniOutcomesContext); the client value only selects which
 * of the caller's own schools to ask about.
 */
import { useAuth } from '@/contexts/AuthContext';
import type { AlumniInternationalFailure } from '@/lib/api/alumni-international';
import type { InternationalViewState } from './InternationalStatePanel';

export function useAlumniOrganizationId(): string | null {
  const { profile } = useAuth();
  const p = profile as { organization_id?: string | null; school_id?: string | null } | null | undefined;
  return p?.organization_id ?? p?.school_id ?? null;
}

/** Administrators see the missing-prerequisite list (Screen Requirements). */
export function useIsAlumniAdministrator(): boolean {
  const { hasRole } = useAuth() as { hasRole?: (role: string) => boolean };
  return typeof hasRole === 'function' && (hasRole('admin') || hasRole('principal'));
}

export function failureViewState(failure: AlumniInternationalFailure): InternationalViewState {
  switch (failure.kind) {
    case 'offline':
      return 'offline';
    case 'denied':
      return 'denied';
    case 'disabled':
      return 'disabled';
    case 'journey_not_admitted':
      return 'not_admitted';
    default:
      return 'error';
  }
}
