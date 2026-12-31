/**
 * Feature 31 FR-001.d: a grant-only administrator names and clears the class
 * teacher of a section on the routed assignment screen, typing no id. The real
 * route guard, capability hook and projection store; only the signed-in user
 * and the transport are stubbed.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => {
  const auth = {
    user: { id: 'administrator-1' },
    profile: { id: 'administrator-1', tenant_id: 'tenant-1' },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentOrganizationId: () => '50000000-0000-4000-8000-000000000001',
  };
  return { useAuth: () => auth };
});
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));

import { RBACRoute } from '@/components/RBACRoute';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import StaffAssignmentsPage from '@/pages/academic/versions/StaffAssignmentsPage';
import { ACADEMIC_VERSION_PATHS } from '@/routes/academic-versions.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const SECTION = 'c0000000-0000-4000-8000-000000000001';
const STAFF = '40000000-0000-4000-8000-000000000001';
const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const listed = <T,>(data: T[]) => envelope({ pagination: 'LIVE_KEYSET', data, meta: { limit: 100, hasMore: false, nextCursor: null } });

let teacher: { staff_id: string; display_name: string } | null = null;

function admits(ids: string[]) {
  transport.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities')
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: [...emittable(ids)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    if (url === '/academic/class-teachers')
      return listed([{ section_id: SECTION, section_name: 'East', class_name: 'Grade 4', academic_year_name: '2027', teacher }]);
    if (url === '/academic/assignments' || url === '/academic/cohorts') return listed([]);
    if (url === '/academic/assignments/staff-choices') return listed([]);
    if (url === '/academic/staff-choices') return listed([{ id: STAFF, display_name: 'Amina Otieno' }]);
    throw new Error(`unexpected GET ${url}`);
  });
}

function open() {
  const path = ACADEMIC_VERSION_PATHS.assignments;
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={<RBACRoute path={path}><StaffAssignmentsPage /></RBACRoute>} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const NAME = 'Grade 4 East (2027)';
const row = async () => (await screen.findByRole('rowheader', { name: NAME })).closest('tr') as HTMLElement;

beforeEach(() => {
  __resetProjectionStoreForTests();
  teacher = null;
  for (const verb of Object.values(transport)) verb.mockReset();
  transport.put.mockImplementation(async (_url: string, body: { staff_id: string }) => {
    teacher = { staff_id: body.staff_id, display_name: 'Amina Otieno' };
    return envelope({ section_id: SECTION, teacher_staff_id: body.staff_id });
  });
  transport.delete.mockImplementation(async () => {
    teacher = null;
    return envelope({ section_id: SECTION, teacher_staff_id: null });
  });
});

describe('class teachers on the assignment screen', () => {
  it('names a class teacher from the staff list and then clears it, typing no id', async () => {
    const user = userEvent.setup();
    admits(['BP-ACADEMIC-ASSIGNMENT-001']);
    open();
    const section = await row();
    expect(within(section).getByText('No class teacher')).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: `Choose class teacher of ${NAME}` }));
    await user.click(screen.getByRole('combobox', { name: `Class teacher of ${NAME}` }));
    await user.click(await screen.findByRole('option', { name: 'Amina Otieno' }));
    await user.click(screen.getByRole('button', { name: 'Save class teacher' }));
    await waitFor(() => expect(transport.put).toHaveBeenCalledWith(`/academic/class-teachers/${SECTION}`, {
      staff_id: STAFF, intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    }));
    expect(await within(await row()).findByText('Amina Otieno')).toBeInTheDocument();

    await user.click(within(await row()).getByRole('button', { name: `Clear class teacher of ${NAME}` }));
    await waitFor(() => expect(transport.delete).toHaveBeenCalledWith(`/academic/class-teachers/${SECTION}`, {
      params: { intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/) },
    }));
    expect(await within(await row()).findByText('No class teacher')).toBeInTheDocument();
  });

  it('says why a refused choice was not saved, and retries the same intent', async () => {
    const user = userEvent.setup();
    admits(['BP-ACADEMIC-ASSIGNMENT-001']);
    transport.put.mockRejectedValue({ response: { status: 404, data: { success: false, error: { code: 'RESOURCE.NOT_FOUND', message: 'Class section or staff member not found' } } } });
    open();
    await user.click(within(await row()).getByRole('button', { name: `Choose class teacher of ${NAME}` }));
    await user.click(screen.getByRole('combobox', { name: `Class teacher of ${NAME}` }));
    await user.click(await screen.findByRole('option', { name: 'Amina Otieno' }));
    await user.click(screen.getByRole('button', { name: 'Save class teacher' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Class section or staff member not found');
    expect(within(await row()).getByText('No class teacher')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save class teacher' }));
    await waitFor(() => expect(transport.put).toHaveBeenCalledTimes(2));
    const [first, second] = transport.put.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toBe(first);
  });

  it('shows no class teacher list and asks for none without the grant', async () => {
    admits(['BP-ACADEMIC-COHORT-001']);
    open();
    await waitFor(() => expect(transport.get.mock.calls.map(([url]) => url)).toContain('/me/capabilities'));
    expect(screen.queryByRole('heading', { name: 'Class teachers' })).not.toBeInTheDocument();
    expect(transport.get.mock.calls.map(([url]) => url)).not.toContain('/academic/class-teachers');
  });
});
