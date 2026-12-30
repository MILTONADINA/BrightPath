import type { UxViewContext } from '@/lib/ux/ux-contracts';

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
