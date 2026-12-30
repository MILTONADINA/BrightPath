/**
 * Feature 41 FR-010.a (ledger BM-209): in a release build, a menu entry or a
 * palette command whose screen opens with a read the projection does not admit
 * is shown to nobody. The real sidebar filter, menus, capability hook and
 * projection store; only the signed-in user and the transport are stubbed.
 * No id admits these two screens' opening reads today, so the product table
 * admits nobody. The "admitted" side of the filter is proved with an injected
 * table of emittable ids; the other menus' in FR-010.menuOpenerShown.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), roles: [] as { role: string }[] }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: state.roles,
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => true,
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

import { CommandMenu } from '@/components/navigation/CommandMenu';
import { BottomNav } from '@/components/mobile/BottomNav';
import { IconSidebar } from '@/components/IconSidebar';
import { FloatingMenu } from '@/components/FloatingMenu';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { filterNavigation, unadmittedNavigationExposures } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPENER_OPERATIONS } from '@/components/navigation/capability-projection/navOpenerOperations';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

const BINDINGS = ['BP-LEARNER-ONBOARD-BATCH-001', 'BP-ASSESSMENT-DEFINE-001'];
/** Emittable ids standing in for the ids the reads will carry. */
const READS = ['BP-ENROLMENT-CREATE-001', 'BP-ENROLMENT-BATCH-001'];
const SCREENS = ['/students', '/academic/assessment-definitions'];
const OPENERS = Object.fromEntries(SCREENS.map((href) => [href, READS]));

const ready = (ids: string[]): CapabilityProjection => ({ status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() });
const sidebar = (ids: string[], mode: string, openers?: Record<string, string[]>) =>
  filterNavigation(buildNavigationItems(() => true, mode), ready(ids), { mode, openers }).items.map((item) => item.href);

describe('FR-010.a sidebar entry and its opening reads', () => {
  it.each(SCREENS)('%s: absent from a release menu while no id admits its reads', (href) => {
    expect(sidebar([...EMITTABLE_CAPABILITY_IDS], 'production')).not.toContain(href);
  });

  it.each(SCREENS)('%s: shown once every read is admitted too', (href) => {
    expect(sidebar([...BINDINGS, ...READS], 'production', OPENERS)).toContain(href);
  });

  it.each(SCREENS)('%s: one admitted read of two is not enough', (href) => {
    expect(sidebar([...BINDINGS, READS[0]], 'production', OPENERS)).not.toContain(href);
  });

  it.each(SCREENS)('%s: unchanged in a test build, and the direct address is untouched', (href) => {
    expect(sidebar(BINDINGS, 'test')).toContain(href);
    expect(routeAdmittedByGrant(href, ready(BINDINGS))).toBe(true);
  });

  it('reports a rendered entry whose reads are not admitted as an exposure', () => {
    const rendered = SCREENS.map((href) => ({ href }));
    expect(unadmittedNavigationExposures(rendered, ready(BINDINGS), { mode: 'production' })).toEqual(SCREENS);
  });

  it('names only ids the server can emit in the product table', () => {
    const named = Object.values(NAV_OPENER_OPERATIONS).flatMap((ids) => ids ?? []);
    expect(named.filter((id) => !EMITTABLE_CAPABILITY_IDS.has(id))).toEqual([]);
  });
});

function serves(ids: string[]) {
  state.get.mockImplementation(async () => ({
    data: {
      release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
      items: [...emittable(ids)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    },
  }));
}

/** Also admitted, so a menu shows something once the projection has landed. */
const CONTROL = 'BP-GRADE-PUBLISH-001';

const MENUS = [
  {
    name: 'command palette',
    element: <CommandMenu />,
    open: () => fireEvent.keyDown(document, { key: 'k', ctrlKey: true }),
    control: () => screen.queryByText('Grades'),
  },
  { name: 'bottom bar', element: <BottomNav />, open: () => undefined, control: () => screen.queryByText('Grades') },
  {
    name: 'icon sidebar',
    element: <IconSidebar isExpanded setIsExpanded={() => undefined} />,
    open: () => undefined,
    control: () => screen.queryByText('Grades'),
  },
  {
    name: 'floating menu',
    element: <FloatingMenu />,
    open: () => fireEvent.click(screen.getByRole('button', { name: 'Open menu' })),
    control: () => screen.queryByText('Grades'),
  },
];

describe('FR-010.a the other menus of a release build', () => {
  const width = window.innerWidth;
  beforeEach(() => {
    vi.stubEnv('MODE', 'production');
    window.innerWidth = 375;
    Element.prototype.scrollIntoView = vi.fn();
    __resetProjectionStoreForTests();
    state.get.mockReset();
    state.roles = [];
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    window.innerWidth = width;
  });

  async function show(menu: (typeof MENUS)[number], ids: string[]) {
    serves(ids);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{menu.element}</MemoryRouter>
      </QueryClientProvider>,
    );
    menu.open();
    await waitFor(() => expect(menu.control()).toBeInTheDocument());
  }

  it.each(MENUS)('$name: a school role label does not bring Students back', async (menu) => {
    state.roles = [{ role: 'admin' }];
    await show(menu, [...BINDINGS, CONTROL]);
    expect(screen.queryByText('Students')).not.toBeInTheDocument();
  });

  it.each(MENUS)('$name: no Students while its reads are not admitted', async (menu) => {
    await show(menu, [...BINDINGS, CONTROL]);
    expect(screen.queryByText('Students')).not.toBeInTheDocument();
  });

});
