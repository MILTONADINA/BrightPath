import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { portalRouteInBuild, routesInBuild } from '@/routes/release-profile-routes';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { PORTAL_ENABLED_SCREENS } from '@/release/enabled-screens';
import { emittable } from '@/tests/support/capability-stand-in';

const projection = { status: 'ready' as const, admitted: emittable(['BP-REPORT-VIEW-001']), fetchedAtMs: 100 };

describe('INV-SEC-300 enabled screens default closed', () => {
  it.each([
    ['/teacher/attendance/configured', 'BP-ATTENDANCE-SESSION-001'],
    ['/grades/class-entry', 'BP-GRADE-DRAFT-001'],
    ['/academic/assessment-policies', 'BP-ASSESSMENT-POLICY-001'],
    ['/platform-admin/administrator-invitations', 'BP-INVITATION-ISSUE-001'],
  ])('retains the integrated first-school screen %s with its list A requirement', (route, requirement) => {
    const entry = PORTAL_ENABLED_SCREENS.find((screen) => screen.route === route);
    expect(entry?.requirements).toContain(requirement);
    expect(portalRouteInBuild(route, 'production')).toBe(true);
    expect(portalRouteInBuild(`${route}/unlisted`, 'production')).toBe(false);
  });

  it('refuses unknown screens even with a role, explicit operation or admitted binding', () => {
    expect(portalRouteInBuild('/new-screen', 'production')).toBe(false);
    expect(portalRouteInBuild('/students/new-screen', 'production')).toBe(false);
    expect(filterNavigation([{ href: '/new-screen', role: 'admin', operationId: 'BP-REPORT-VIEW-001' }], projection,
      { nowMs: 100, mode: 'production' }).items).toEqual([]);
  });

  it('filters nested routes without admitting unlisted index or descendant screens', () => {
    const routes: RouteObject[] = [{ path: '/students', children: [
      { index: true }, { path: 'onboard' }, { path: 'new-screen' },
    ] }, { path: '/new-screen' }];
    expect(routesInBuild(routes, 'production')).toEqual([{ path: '/students', children: [
      { index: true }, { path: 'onboard' },
    ] }]);
    expect(portalRouteInBuild('/academic/enrollments', 'production')).toBe(true);
    expect(portalRouteInBuild('/academic/enrollments/class-1', 'production')).toBe(true);
    expect(portalRouteInBuild('/academic/enrollments/class-1/extra', 'production')).toBe(false);
    expect(portalRouteInBuild('/grades/assessment/item-1', 'staging')).toBe(true);
  });

  it('retains enabled navigation only with a fresh admitted operation', () => {
    const items = [{ href: '/students/onboard', operationId: 'BP-REPORT-VIEW-001' }];
    expect(filterNavigation(items, projection, { nowMs: 100, mode: 'production' }).items).toEqual(items);
    expect(filterNavigation(items, { ...projection, admitted: new Set() }, { nowMs: 100, mode: 'production' }).items).toEqual([]);
    expect(portalRouteInBuild('/new-screen', 'development')).toBe(true);
  });
});
