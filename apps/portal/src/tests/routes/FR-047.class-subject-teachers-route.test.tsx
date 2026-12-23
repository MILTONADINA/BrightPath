/**
 * Feature 31 FR-047 (BP-ACADEMIC-ASSIGNMENT-001): a school administrator
 * chooses the teacher of a class subject on the routed staff assignments page.
 * The route element, guard, capability projection and page are the real ones;
 * only the network and the signed-in session are stand-ins.
 */
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { emittable } from '@/tests/support/capability-stand-in';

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
import { academicVersionRoutes, ACADEMIC_VERSION_PATHS } from '@/routes/academic-versions.routes';

expect.extend(toHaveNoViolations);

const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 30_000;
const OPTIONS = '/timetables/assign-teacher/options';
const EAST = 'c1000000-0000-4000-8000-000000000001';
const WEST = 'c2000000-0000-4000-8000-000000000002';
const MATHS = 'b1000000-0000-4000-8000-000000000001';
const TEACHER = 'a1000000-0000-4000-8000-000000000001';

const reply = <T,>(data: T) => Promise.resolve({ data: { success: true, data } });
const options = <T,>(items: T[], next_cursor: string | null = null) => reply({ items, next_cursor });

const taught = {
  id: 'd1000000-0000-4000-8000-000000000001', classId: EAST, sectionName: 'East', className: 'Grade 4',
  subjectId: MATHS, subjectName: 'Mathematics', userId: TEACHER, displayName: 'Amina Otieno',
};

/** A school administrator; the server admits exactly the assignment capability. */
function signIn(assigned: () => Array<typeof taught>) {
  session.auth = {
    user: { id: 'admin-1' },
    profile: { id: 'admin-1', tenant_id: 'tenant-1', full_name: 'School Admin' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string, config?: { params?: Record<string, string> }) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...emittable(['BP-ACADEMIC-ASSIGNMENT-001'])].map((operation_id) => (
          { operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/academic/assignments') {
      return reply({ data: [], meta: { limit: 50, hasMore: false, nextCursor: null } });
    }
    if (url === `${OPTIONS}/class-sections`) {
      // Two pages: the screen follows next_cursor.
      return config?.params?.after
        ? options([{ classId: WEST, sectionName: 'West', className: 'Grade 4' }])
        : options([{ classId: EAST, sectionName: 'East', className: 'Grade 4' }], EAST);
    }
    if (url === `${OPTIONS}/subjects`) return options([{ subjectId: MATHS, name: 'Mathematics', code: 'MATH' }]);
    if (url === `${OPTIONS}/teachers`) return options([{ userId: TEACHER, displayName: 'Amina Otieno' }]);
    if (url === `${OPTIONS}/assignments`) return options(assigned());
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

function withQueries({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
}

async function openSection() {
  const route = academicVersionRoutes.find((candidate) => candidate.path === ACADEMIC_VERSION_PATHS.assignments);
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter(
    [{ path: ACADEMIC_VERSION_PATHS.assignments, element }, { path: '*', element: <p>another page</p> }],
    { initialEntries: [ACADEMIC_VERSION_PATHS.assignments] },
  );
  render(<RouterProvider router={router} />, { wrapper: withQueries });
  return screen.findByRole('region', { name: 'Class subject teachers' }, PAGE_LOAD);
}

async function choose(user: ReturnType<typeof userEvent.setup>, section: HTMLElement, field: string, option: string) {
  const box = within(section).getByRole('combobox', { name: field });
  await waitFor(() => expect(box).not.toHaveAttribute('aria-disabled', 'true'), PAGE_LOAD);
  await user.click(box);
  await user.click(await screen.findByRole('option', { name: option }, PAGE_LOAD));
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: class subject teachers', () => {
  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: three choices and nothing typed assign the teacher, who is then shown', async () => {
    let rows: Array<typeof taught> = [];
    signIn(() => rows);
    post.mockImplementation(() => {
      rows = [taught];
      return reply({ id: taught.id });
    });
    const user = userEvent.setup();
    const section = await openSection();
    expect(await within(section).findByText('No class subject has a teacher yet.', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(within(section).queryAllByRole('textbox')).toEqual([]);
    const save = within(section).getByRole('button', { name: 'Assign teacher' });
    expect(save).toBeDisabled();

    await choose(user, section, 'Class', 'Grade 4 East');
    await choose(user, section, 'Subject', 'Mathematics (MATH)');
    await choose(user, section, 'Teacher', 'Amina Otieno');
    await user.click(save);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/timetables/assign-teacher', { userId: TEACHER, subjectId: MATHS, classId: EAST });
    expect(get).toHaveBeenCalledWith(`${OPTIONS}/teachers`, { params: { class_section_id: EAST } });
    const table = await within(section).findByRole('table', { name: 'Teachers by class subject' }, PAGE_LOAD);
    expect(within(within(table).getByRole('row', { name: /Mathematics/ })).getAllByRole('cell').map((cell) => cell.textContent))
      .toEqual(['Grade 4 East', 'Mathematics', 'Amina Otieno']);
    expect(await within(section).findByText('Amina Otieno now teaches Mathematics in Grade 4 East.')).toBeInTheDocument();
    expect(await axe(section)).toHaveNoViolations();
  }, SLOW);

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: a class subject that has a teacher says who is replaced, and a refusal is shown', async () => {
    signIn(() => [taught]);
    post.mockRejectedValue({
      response: { status: 404, data: { error: { code: 'RESOURCE.NOT_FOUND', message: 'Class section not found' } } },
    });
    const user = userEvent.setup();
    const section = await openSection();

    // The second page of class sections is offered too.
    await choose(user, section, 'Class', 'Grade 4 West');
    await choose(user, section, 'Class', 'Grade 4 East');
    await choose(user, section, 'Subject', 'Mathematics (MATH)');
    expect(within(section).getByText('Assigning replaces Amina Otieno.')).toBeInTheDocument();
    await choose(user, section, 'Teacher', 'Amina Otieno');
    await user.click(within(section).getByRole('button', { name: 'Assign teacher' }));

    expect(await within(section).findByRole('alert')).toHaveTextContent('Class section not found');
    expect(within(section).queryByText(/now teaches/)).toBeNull();
  }, SLOW);
});
