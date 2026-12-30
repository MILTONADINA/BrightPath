/**
 * Feature 41 FR-010.a (ledger BM-209): the menus outside the sidebar filter show
 * an entry once its opening reads are admitted. The opener table is replaced by
 * one naming an emittable id; only the signed-in user and transport are stubbed.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => true,
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

vi.mock('@/components/navigation/capability-projection/navOpenerOperations', () => ({
  NAV_OPENER_OPERATIONS: { '/students': ['BP-ENROLMENT-CREATE-001'] },
}));

import { CommandMenu } from '@/components/navigation/CommandMenu';
import { BottomNav } from '@/components/mobile/BottomNav';
import { IconSidebar } from '@/components/IconSidebar';
import { FloatingMenu } from '@/components/FloatingMenu';
import { emittable } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const BINDINGS = ['BP-LEARNER-ONBOARD-BATCH-001'];
const READ = 'BP-ENROLMENT-CREATE-001';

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

  it.each(MENUS)('$name: Students once its reads are admitted', async (menu) => {
    await show(menu, [...BINDINGS, CONTROL, READ]);
    expect(await screen.findByText('Students')).toBeInTheDocument();
  });

  it.each(MENUS)('$name: no Students without the read', async (menu) => {
    await show(menu, [...BINDINGS, CONTROL]);
    expect(screen.queryByText('Students')).not.toBeInTheDocument();
  });
});
