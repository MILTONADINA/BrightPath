/**
 * BP-RELEASE-AC-001 FR-017, feature 04 (admissions): navigation. While the release profile keeps
 * the admissions rows disabled, their navigation is absent. The server half (typed denial on every
 * route and job) is backend/src/admissions/fr-017-*.spec.ts. This is the navigation half through
 * the real menu builder, command palette, role allowlists and grant routing.
 * /tertiary/admissions is feature 84's screen, not one of these rows.
 */
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const navigate = vi.hoisted(() => vi.fn());

// The palette is given a person allowed on every route, so only its own list can leave one out.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, isLoading: false }),
}));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canAccessRoute: () => true, isCapabilityLoading: false }),
}));
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useNavigate: () => navigate,
}));
vi.mock('@/components/ui/command', () => ({
  CommandDialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div role="dialog">{children}</div> : null,
  CommandEmpty: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CommandGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CommandInput: () => <input />,
  CommandItem: ({ children, onSelect }: { children: React.ReactNode; onSelect: () => void }) => (
    <button onClick={onSelect}>{children}</button>
  ),
  CommandList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { CommandMenu } from '@/components/navigation/CommandMenu';
import {
  capabilityOwnersForRoute,
  isUniversalAuthenticatedRoute,
} from '@/hooks/useCapabilities/capability-route-policy';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { ADMISSIONS_PATHS } from '@/pages/admissions/components/ApplicationNav.helpers';
import { admissionsRoutes, ADMISSIONS_ROUTE_ROOT } from '@/routes/admissions.routes';
import { emittable } from '@/tests/support/capability-stand-in';
import type { CapabilityProjection } from './capabilityProjection.types';
import { routeAdmittedByGrant } from './grantRouting';
import { NAV_OPERATION_BINDINGS } from './navOperationBindings';

const NOW = 10_000;
const isAdmissions = (href: string) =>
  href === ADMISSIONS_ROUTE_ROOT || href.startsWith(`${ADMISSIONS_ROUTE_ROOT}/`);

/** Every admissions screen, as mounted and as the screens themselves address it. */
const PATHS = [
  ADMISSIONS_ROUTE_ROOT,
  ...admissionsRoutes.map((route) => String(route.path).replace(':id', 'a1')),
  ...Object.values(ADMISSIONS_PATHS).map((path) => (typeof path === 'string' ? path : path('a1'))),
];

/** The only places that may hold an admissions path: the screens, their routes and their API client. */
const MAY_NAME_ADMISSIONS = [
  '/src/pages/admissions/',
  '/src/routes/admissions.routes.tsx',
  '/src/lib/api/admissions-api.ts',
];
const SOURCES = import.meta.glob<string>(
  ['/src/**/*.{ts,tsx}', '!/src/**/*.{test,spec}.{ts,tsx}'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
);

describe('feature 04 BP-RELEASE-AC-001 FR-017 admissions navigation is absent', () => {
  it('feature 04 BP-RELEASE-AC-001 FR-017: no role menu or bound-screen entry offers an admissions screen, even with every route allowed', () => {
    const offered = buildNavigationItems(() => true).map((item) => item.href);
    expect(offered).toContain('/students');
    expect(offered.filter(isAdmissions)).toEqual([]);
  });

  it('feature 04 BP-RELEASE-AC-001 FR-017: the command palette offers no admissions command', () => {
    render(<CommandMenu />);
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    const commands = within(screen.getByRole('dialog')).getAllByRole('button');
    for (const command of commands) {
      fireEvent.click(command);
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    }
    const targets = navigate.mock.calls.map(([path]) => String(path));
    expect(targets).toContain('/students');
    expect(targets.filter(isAdmissions)).toEqual([]);
  });

  it('feature 04 BP-RELEASE-AC-001 FR-017: no role allowlist and no grant opens an admissions screen, and no other portal source links to one', () => {
    const everyBoundOperation: CapabilityProjection = {
      status: 'ready',
      admitted: emittable(Object.values(NAV_OPERATION_BINDINGS)),
      fetchedAtMs: NOW,
    };
    expect(capabilityOwnersForRoute('/students')).not.toEqual([]);
    expect(routeAdmittedByGrant('/students', everyBoundOperation, undefined, NOW)).toBe(true);
    expect(Object.keys(NAV_OPERATION_BINDINGS).filter(isAdmissions)).toEqual([]);
    for (const path of PATHS) {
      expect(capabilityOwnersForRoute(path), path).toEqual([]);
      expect(isUniversalAuthenticatedRoute(path), path).toBe(false);
      expect(routeAdmittedByGrant(path, everyBoundOperation, undefined, NOW), path).toBe(false);
    }

    const namesAdmissions = Object.keys(SOURCES).filter((file) =>
      /['"`]\/admissions(?![\w-])/.test(SOURCES[file])
    );
    expect(namesAdmissions).toContain('/src/routes/admissions.routes.tsx');
    expect(
      namesAdmissions.filter(
        (file) => !MAY_NAME_ADMISSIONS.some((allowed) => file.startsWith(allowed))
      )
    ).toEqual([]);
  });
});
