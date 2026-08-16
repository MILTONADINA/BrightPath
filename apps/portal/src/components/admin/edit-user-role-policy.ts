import { normalizeRoles } from '@/contexts/auth-utils';
import { ROLE_HIERARCHY } from '@/lib/rbac-constants';

const PLATFORM_ONLY = new Set(['platform_admin', 'vendor']);
const GOVERNANCE = new Set(['owner', 'org_admin']);

export function canonicalRoleNames(rows: Array<{ role?: string }>): string[] {
  return [...new Set(normalizeRoles(rows).map(({ role }) => role))];
}

export function canActorManageRole(
  actorRows: Array<{ role?: string }>,
  targetRole: string,
): boolean {
  const actorRoles = canonicalRoleNames(actorRows);
  if (actorRoles.includes('platform_admin')) return true;
  if (PLATFORM_ONLY.has(targetRole)) return false;
  if (GOVERNANCE.has(targetRole)) return actorRoles.includes('owner');
  const actorLevel = Math.min(
    ...actorRoles.map((role) => ROLE_HIERARCHY[role] ?? Number.POSITIVE_INFINITY),
  );
  const targetLevel = ROLE_HIERARCHY[targetRole];
  return Number.isFinite(actorLevel) && targetLevel !== undefined && actorLevel <= targetLevel;
}
