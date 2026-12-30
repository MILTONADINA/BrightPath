/**
 * BP-RELEASE-AC-001 FR-005, feature 24 (locale policy): navigation. The row says a requirement
 * not named by an approved release profile has no reachable success path: routes, navigation
 * and jobs are absent or denied at the server. The server half (every route refused by the real
 * admission guard, no job) is feature-24-fr-005-release-gate.spec.ts. This is the navigation
 * half through the real menu builders, the real filter and the real grant routing: no menu
 * offers a locale-policy entry, and a screen opens only when the server admitted its operation,
 * never for a role label, a binding alone or a client flag.
 */
import { describe, expect, it } from 'vitest';
import type { NavItem } from '@/hooks/useRoleNavigation';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import { addAdminNavItems } from '@/hooks/useRoleNavigation/nav-admin';
import { addPlatformOwnerNavItems } from '@/hooks/useRoleNavigation/nav-platform-owner';
import { addSupportNavItems } from '@/hooks/useRoleNavigation/nav-support';
import { LOCALE_POLICY_PATHS } from '@/routes/locale-policy.routes';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation, unadmittedNavigationExposures } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 10_000;
const ready = (ids: string[]): CapabilityProjection => ({ status: 'ready', admitted: emittable(ids), fetchedAtMs: NOW });
const loading: CapabilityProjection = { status: 'loading' };
const FEATURE_24_PATHS = Object.values(LOCALE_POLICY_PATHS);
const FEATURE_24_PREFIX = LOCALE_POLICY_PATHS.root;

function allRoleMenus(): NavItem[] {
  const offered: NavItem[] = [];
  const add = (item: NavItem) => offered.push(item);
  const allowAll = () => true;
  addPlatformOwnerNavItems(add, allowAll);
  addAdminNavItems(add, allowAll);
  addAcademicNavItems(add, allowAll);
  addSupportNavItems(add, allowAll);
  return offered;
}

const hrefsOf = (items: readonly NavItem[]): string[] =>
  items.flatMap((item) => [item.href, ...hrefsOf((item.children ?? []) as NavItem[])]);

describe('BP-RELEASE-AC-001 FR-005 feature 24 locale-policy navigation', () => {
  it('BP-RELEASE-AC-001 FR-005: no role-driven menu offers a locale-policy entry even with every route allowed', () => {
    const offered = allRoleMenus();
    expect(offered.length).toBeGreaterThan(0);
    expect(hrefsOf(offered).filter((href) => href.startsWith(FEATURE_24_PREFIX))).toEqual([]);
  });

  it('BP-RELEASE-AC-001 FR-005: with nothing admitted by the server every locale-policy entry is absent and none is exposed', () => {
    const candidates = FEATURE_24_PATHS.map((href) => ({ href, label: href, role: 'super_admin' }));
    const projection = ready(['school.settings.update', 'attendance.mark']);
    const rendered = filterNavigation(candidates, projection, { nowMs: NOW }).items;
    expect(rendered).toEqual([]);
    expect(unadmittedNavigationExposures(candidates, projection, { nowMs: NOW })).toEqual(FEATURE_24_PATHS);
    for (const path of FEATURE_24_PATHS) {
      expect(routeAdmittedByGrant(path, projection, undefined, NOW)).toBe(false);
    }
  });

  it('BP-RELEASE-AC-001 FR-005: a role label, a binding or a client flag adds no entry: only the server admitted operation does, and the settings root, privacy and safeguarding screens have no binding at all', () => {
    const unbound = [LOCALE_POLICY_PATHS.root, LOCALE_POLICY_PATHS.privacyRights, LOCALE_POLICY_PATHS.safeguarding];
    for (const path of unbound) expect(Object.keys(NAV_OPERATION_BINDINGS)).not.toContain(path);
    const everyBoundOperation = ready(Object.values(NAV_OPERATION_BINDINGS));
    for (const path of unbound) {
      expect(routeAdmittedByGrant(path, everyBoundOperation, undefined, NOW)).toBe(false);
    }
    const labelled = [{ href: LOCALE_POLICY_PATHS.levels, label: 'Level structure', role: 'super_admin', enabled: true }];
    expect(filterNavigation(labelled, ready([]), { nowMs: NOW }).items).toEqual([]);
    expect(filterNavigation(labelled, loading, { nowMs: NOW }).items).toEqual([]);
    // Only the server's admitted operation opens a bound screen, and never the neighbouring one.
    expect(routeAdmittedByGrant(LOCALE_POLICY_PATHS.levels, ready(['BP-ACADEMIC-LEVEL-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant(LOCALE_POLICY_PATHS.subjects, ready(['BP-ACADEMIC-LEVEL-001']), undefined, NOW)).toBe(false);
  });
});
