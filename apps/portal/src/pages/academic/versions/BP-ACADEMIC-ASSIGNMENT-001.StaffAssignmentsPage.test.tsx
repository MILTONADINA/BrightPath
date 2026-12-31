/**
 * BP-ACADEMIC-ASSIGNMENT-001 (feature 31 FR-001, FR-002): the teaching
 * assignment screen assigns one staff member to one subject of one published
 * cohort version for an effective range, exactly as backend/openapi.json
 * declares, and shows the server's stale-employment refusal unchanged.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';
import { emittable } from '@/tests/support/capability-stand-in';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (url: string, ...args: unknown[]) => url === '/academic/class-teachers'
      ? Promise.resolve(envelope({ data: [], meta: { limit: 100, hasMore: false, nextCursor: null } }))
      : url === '/academic/assignments/staff-choices'
      ? Promise.resolve(envelope({ data: [{ id: STAFF, staff_number: 'S-1', name: 'Amina Otieno' }], meta: { limit: 100, hasMore: false } }))
      : url === '/academic/cohorts'
      ? Promise.resolve(envelope({ data: [{ id: COHORT, name: 'Grade 7 East', level_code: 'G7', version_no: 1, status: 'published' }], meta: { limit: 100, hasMore: false } }))
      : mockGet(url, ...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
// The pickers ask for a list only while the projection admits its capability.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({}) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) =>
    emittable(['BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001', 'BP-ACADEMIC-ASSIGNMENT-001']).has(operation),
}));

import StaffAssignmentsPage from './StaffAssignmentsPage';

expect.extend(toHaveNoViolations);

const STAFF = '5e1f000f-0000-4000-8000-000000000003';
const COHORT = '7c000000-0000-4000-8000-000000000001';
const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const assignment = {
  id: '7d000000-0000-4000-8000-000000000001',
  assignment_key: '7d000000-0000-4000-8000-0000000000aa',
  version_no: 1,
  staff_id: STAFF,
  cohort_version_id: COHORT,
  subject_code: 'MATH',
  effective_from: '2026-11-26',
  effective_to: null,
  status: 'published',
  published_at: '2026-11-26T09:00:00.000Z',
};
const EMPTY = envelope({ data: [], meta: { limit: 50, hasMore: false, nextCursor: null } });

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StaffAssignmentsPage />
    </QueryClientProvider>,
  );
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, lastDay = '') {
  await user.click(await screen.findByRole('combobox', { name: 'Staff member' }));
  await user.click(await screen.findByRole('option', { name: 'Amina Otieno (S-1)' }));
  await user.click(await screen.findByRole('combobox', { name: 'Published cohort version' }));
  await user.click(await screen.findByRole('option', { name: /^Grade 7 East/ }));
  await user.type(screen.getByLabelText('Subject code'), 'MATH');
  await user.type(screen.getByLabelText('First day (YYYY-MM-DD)'), '2026-11-26');
  if (lastDay) await user.type(screen.getByLabelText('Last day (YYYY-MM-DD, optional)'), lastDay);
  await user.click(screen.getByRole('button', { name: 'Save assignment' }));
}

describe('BP-ACADEMIC-ASSIGNMENT-001 teaching assignments screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001: lists current assignments from GET /academic/assignments with no axe violations', async () => {
    mockGet.mockResolvedValue(envelope({ data: [assignment], meta: { limit: 50, hasMore: false, nextCursor: null } }));
    const { container } = renderPage();
    const table = await screen.findByRole('table', { name: 'Current assignments' });
    expect(table).toHaveTextContent('MATH');
    expect(table).toHaveTextContent('Open-ended');
    expect(mockGet).toHaveBeenCalledWith('/academic/assignments', { params: { limit: 50 } });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001: an open-ended assignment is sent without effective_to and confirmed by its version', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(EMPTY);
    mockPost.mockResolvedValue(envelope(assignment));
    renderPage();
    await screen.findByText('No current assignments yet.');
    await fillForm(user);
    expect(await screen.findByText('Assignment for MATH saved as version 1, from 2026-11-26.')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledWith('/academic/assignments', {
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      staff_id: STAFF,
      cohort_version_id: COHORT,
      subject_code: 'MATH',
      effective_from: '2026-11-26',
    });
  });

  it('BP-ACADEMIC-ASSIGNMENT-001: a bounded assignment sends its last day', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(EMPTY);
    mockPost.mockResolvedValue(envelope({ ...assignment, effective_to: '2027-03-30' }));
    renderPage();
    await screen.findByText('No current assignments yet.');
    await fillForm(user, '2027-03-30');
    await screen.findByText(/saved as version 1/);
    expect(mockPost.mock.calls[0][1]).toMatchObject({ effective_to: '2027-03-30' });
  });

  it('BP-ACADEMIC-ASSIGNMENT-001: shows the server refusal of a range outside the staff member\'s employment (FR-001)', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(EMPTY);
    mockPost.mockRejectedValue({
      response: {
        status: 409,
        data: {
          error: {
            code: 'ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE',
            message: 'The assignment falls outside this staff member’s recorded employment.',
          },
        },
      },
    });
    renderPage();
    await screen.findByText('No current assignments yet.');
    await fillForm(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not accepted');
    expect(alert).toHaveTextContent('outside this staff member’s recorded employment');
  });

  it('BP-ACADEMIC-ASSIGNMENT-001: a principal without the operation reads Not permitted', async () => {
    mockGet.mockRejectedValue({ response: { status: 403, data: { error: { code: 'AUTH.FORBIDDEN', message: 'Forbidden' } } } });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Not permitted');
  });
});
