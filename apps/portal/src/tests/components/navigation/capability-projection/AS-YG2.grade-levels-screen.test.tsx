/**
 * Feature 30 AS-YG2: a person with no role label, admitted only
 * BP-ACADEMIC-LEVEL-001, opens the routed Grade Levels screen and creates a
 * level. The route element, guard, projection and page are the real ones; only
 * the network and the signed-in session are stand-ins.
 */
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const { get, post, session } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => true, subscription: null }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { adminRoutes } from '@/routes/admin.routes';

const SCREEN = '/admin/grade-levels';
const PAGE_LOAD = { timeout: 15_000 };

function signIn(name: string, operations: string[]) {
  session.auth = {
    user: { id: name },
    profile: { id: name, tenant_id: 'tenant-1', full_name: 'Test User' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: operations.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/academic/grade-levels') {
      return Promise.resolve({ data: { data: [], meta: { hasMore: false, nextCursor: null } } });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
  post.mockResolvedValue({ data: { id: 'level-1' } });
}

function openScreen() {
  const route = adminRoutes.find((candidate) => candidate.path === SCREEN);
  const element = route?.children?.[0].element as ReactElement;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [{ path: SCREEN, element }, { path: '*', element: <p>another page</p> }],
    { initialEntries: [SCREEN] },
  );
  render(<RouterProvider router={router} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('AS-YG2 the routed Grade Levels screen', () => {
  it('lets a grant-only holder create a grade level', async () => {
    signIn('staff-1', ['BP-ACADEMIC-LEVEL-001']);
    openScreen();

    fireEvent.click(await screen.findByRole('button', { name: /Add Grade Level/ }, PAGE_LOAD));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Grade 1' } });
    fireEvent.change(within(dialog).getByLabelText('Code'), { target: { value: 'G1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add Grade Level' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/academic/grade-levels', {
      name: 'Grade 1', code: 'G1', level: 1, education_level: 'primary',
    }));
  }, 30_000);

  it('does not open without the grant', async () => {
    signIn('staff-2', []);
    openScreen();

    await waitFor(() => expect(get).toHaveBeenCalledWith('/me/capabilities', expect.anything()), PAGE_LOAD);
    await screen.findByText('another page', {}, PAGE_LOAD);
    expect(screen.queryByRole('button', { name: /Add Grade Level/ })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, 30_000);
});
