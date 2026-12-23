import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { isValidElement, type ReactNode } from 'react';
import { matchRoutes, type RouteObject } from 'react-router-dom';
import { PORTAL_ENABLED_SCREENS } from './enabled-screens';
import { RosterBatchRoutePage } from '@/pages/students/roster-batch/RosterBatchRoute';

const root = resolve(process.cwd(), '../..');
const scope: { screens: { route: string; symbol: string; file: string; requirements: string[]; shell?: boolean }[] } =
  JSON.parse(readFileSync(resolve(root, 'docs/security/inventories/portal-release-calls.scope.json'), 'utf8'));
const modules = import.meta.glob('../routes/*.routes*.{ts,tsx}');

vi.mock('@/utils/lazyWithRetry', () => ({
  lazyWithRetry: (_load: unknown, name: string) => Object.assign(() => null, { displayName: name }),
}));

function componentName(component: unknown): string | undefined {
  // This imported lazy export deliberately has a different name from its page.
  if (component === RosterBatchRoutePage) return 'RosterBatchRoutePage';
  if (typeof component === 'function') {
    return 'displayName' in component && typeof component.displayName === 'string'
      ? component.displayName : component.name;
  }
  // React.lazy retains its uninvoked loader. Read the literal import name;
  // never execute the page (or any business-data request) during the census.
  if (component && typeof component === 'object' && '_payload' in component) {
    const payload = component._payload;
    if (payload && typeof payload === 'object' && '_result' in payload && typeof payload._result === 'function') {
      return String(payload._result).match(/\/([A-Za-z0-9_-]+)(?:\.[tj]sx?)?["']/)?.[1];
    }
  }
  return undefined;
}

function screenNames(node: ReactNode): string[] {
  if (Array.isArray(node)) return node.flatMap(screenNames);
  if (!isValidElement<{ Component?: unknown; children?: ReactNode }>(node)) return [];
  return [componentName(node.type), componentName(node.props.Component)]
    .filter((name): name is string => !!name).concat(screenNames(node.props.children));
}

function mountedScreens(routes: RouteObject[], parent = ''): { path: string; symbol: string }[] {
  return routes.flatMap((route) => {
    const path = route.path?.startsWith('/') ? route.path : [parent, route.path].filter(Boolean).join('/');
    return [...screenNames(route.element).map((symbol) => ({ path, symbol })),
      ...mountedScreens(route.children ?? [], path)];
  });
}

async function declaredRoutes(file: string): Promise<RouteObject[]> {
  const module = await modules[`../routes/${file.split('/').pop()}`]();
  const entries = Object.values(module as Record<string, unknown>);
  const routes = entries.filter((value): value is RouteObject[] => Array.isArray(value));
  if (file.endsWith('public.routes.tsx')) {
    const { getPublicRoutes } = await import('../routes/public.routes');
    routes.push(getPublicRoutes({ publicLayout: () => null, protectedLayout: () => null }));
  }
  return routes.flat();
}

function concrete(route: string): string {
  return route.replace(/:[^/]+/g, 'item-1');
}

describe('INV-VERIFY-240 enabled-screen source census', () => {
  it('contains every first-school inventory screen and only list A requirements', () => {
    const profile = readFileSync(resolve(root, 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md'), 'utf8');
    const listA = profile.split('### A.')[1].split('### B.')[0];
    const enabled = new Map(PORTAL_ENABLED_SCREENS.map((entry) => [entry.route as string, entry]));
    expect(enabled.size).toBe(PORTAL_ENABLED_SCREENS.length);
    for (const screen of scope.screens.filter((entry) => !entry.shell)) {
      expect(enabled.get(screen.route), screen.route).toEqual({
        route: screen.route, symbol: screen.symbol, file: screen.file, requirements: screen.requirements,
      });
    }
    for (const entry of PORTAL_ENABLED_SCREENS) {
      expect(entry.requirements.length).toBeGreaterThan(0);
      for (const requirement of entry.requirements) expect(listA, entry.route).toContain('`' + requirement + '`');
    }
  });

  it('resolves every enabled screen to its actual file, symbol and mounted route', async () => {
    const files = [...new Set(PORTAL_ENABLED_SCREENS.map((entry) => entry.file))];
    for (const file of files) {
      // The declared file is the route module that is imported and matched below.
      expect(Object.keys(modules), file).toContain(`../routes/${file.split('/').pop()}`);
      expect(file).toBe(`apps/portal/src/routes/${file.split('/').pop()}`);
      const routes = await declaredRoutes(file);
      for (const entry of PORTAL_ENABLED_SCREENS.filter((screen) => screen.file === file)) {
        const matches = matchRoutes(routes, concrete(entry.route));
        expect(matches, entry.route).not.toBeNull();
        expect(matches?.some(({ route }) => screenNames(route.element).includes(entry.symbol)), entry.route).toBe(true);
      }
    }
  });

  it('refuses a mounted alias of a first-school screen until the list names it', async () => {
    const enabled = new Set(PORTAL_ENABLED_SCREENS.map((entry) => entry.route as string));
    for (const file of Object.keys(modules)) {
      const known = new Set(PORTAL_ENABLED_SCREENS
        .filter((entry) => entry.file.endsWith('/' + file.split('/').pop()))
        .map((entry) => entry.symbol as string));
      const routes = await declaredRoutes(file);
      for (const mount of mountedScreens(routes)) {
        if (known.has(mount.symbol)) expect(enabled.has(mount.path), `${file}: ${mount.path}`).toBe(true);
      }
    }
  });
});
