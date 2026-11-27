/**
 * Feature 40 FR-015 (BP-UX-PERFORMANCE-SEMANTICS-001), Edge Cases "cached view
 * from a previous principal on a shared device": the authenticated portal
 * shell is mounted inside PrincipalCacheBoundary, keyed by principal + tenant
 * + school. On any change of the three the React Query cache is cleared
 * BEFORE the first paint of the new context, and component state of the old
 * context is discarded (the subtree is re-keyed), so no cached content of
 * another principal can flash.
 *
 * Mount point (integrator, see .git/p5-stage/s40-portal-shell-tables/wiring.md):
 * inside AuthProvider and QueryClientProvider, around <AppRoutes /> in
 * apps/portal/src/AuthenticatedApplication.tsx.
 *
 * Presentation only: NestJS remains the authorization boundary.
 */
import { useQueryClient } from '@tanstack/react-query';
import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { PrincipalCacheBoundary } from '@/components/ux';
import { useAuth } from '@/contexts/AuthContext';
import type { UxViewContext } from '@/lib/ux/ux-contracts';

/** Partition value used while the profile has not named a tenant or school yet. */
export const UNSCOPED = '-';

/**
 * The view context of the signed-in principal. A profile that is momentarily
 * absent for the SAME principal (a profile refresh) keeps the last known
 * tenant/school instead of re-keying the whole shell; any different value,
 * or a different principal, is a new context.
 */
export function principalViewContext(
  principalId: string | null | undefined,
  tenantId: string | null | undefined,
  schoolId: string | null | undefined,
  previous: UxViewContext | null,
): UxViewContext | null {
  if (!principalId) return null;
  const same = previous?.principalId === principalId;
  return {
    principalId,
    tenantId: tenantId ?? (same ? previous!.tenantId : UNSCOPED),
    schoolId: schoolId ?? (same ? previous!.schoolId : UNSCOPED),
  };
}

/** Signed out: render the public routes, but clear caches left by the last principal first. */
function SignedOutShell({ clear, children }: { clear: () => void; children: ReactNode }) {
  useLayoutEffect(() => {
    clear();
  }, [clear]);
  return <Fragment key="signed-out">{children}</Fragment>;
}

export function PortalPrincipalBoundary({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { user, getCurrentTenantId, getCurrentOrganizationId } = useAuth();
  const last = useRef<UxViewContext | null>(null);

  const principalId = user?.id ?? null;
  const tenantId = getCurrentTenantId();
  const schoolId = getCurrentOrganizationId();
  const next = principalViewContext(principalId, tenantId, schoolId, last.current);
  const partition = next ? `${next.principalId}|${next.tenantId}|${next.schoolId}` : null;
  // Stable identity per partition so the boundary's effect does not re-run on every render.
  const context = useMemo(() => next, [partition]); // eslint-disable-line react-hooks/exhaustive-deps
  last.current = context;

  const clearCaches = useCallback(() => {
    queryClient.clear();
  }, [queryClient]);

  if (!context) return <SignedOutShell clear={clearCaches}>{children}</SignedOutShell>;
  return (
    <PrincipalCacheBoundary context={context} clearCaches={clearCaches}>
      {children}
    </PrincipalCacheBoundary>
  );
}

export default PortalPrincipalBoundary;
