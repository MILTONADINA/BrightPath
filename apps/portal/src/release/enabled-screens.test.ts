import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { portalRouteInBuild, routesInBuild } from '@/routes/release-profile-routes';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';

const projection = { status: 'ready' as const, admitted: new Set(['BP-REPORT-VIEW-001']), fetchedAtMs: 100 };

describe('INV-SEC-300 enabled screens default closed', () => {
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
    const items = [{ href: '/students', operationId: 'BP-REPORT-VIEW-001' }];
    expect(filterNavigation(items, projection, { nowMs: 100, mode: 'production' }).items).toEqual(items);
    expect(filterNavigation(items, { ...projection, admitted: new Set() }, { nowMs: 100, mode: 'production' }).items).toEqual([]);
    expect(portalRouteInBuild('/new-screen', 'development')).toBe(true);
  });
});
