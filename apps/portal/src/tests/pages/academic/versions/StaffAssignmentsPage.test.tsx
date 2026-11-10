// BP-ACADEMIC-ASSIGNMENT-001 portal screen (FR-001): an assignment has an effective
// range, a change is a new version under the same key, a date range that ends
// before it starts is refused in plain words, and a server refusal is shown with
// its code.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: 'org-1' } }),
}));

import StaffAssignmentsPage from '@/pages/academic/versions/StaffAssignmentsPage';
import { assignmentFormProblem } from '@/pages/academic/versions/assignment-form';

const STAFF = '44444444-4444-4444-8444-444444444444';
const COHORT_VERSION = '55555555-5555-4555-8555-555555555555';
const KEY = '66666666-6666-4666-8666-666666666666';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StaffAssignmentsPage />
    </QueryClientProvider>
  );
}

function fillAssignment(overrides: Partial<Record<'from' | 'to' | 'subject', string>> = {}) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Staff member ID' }), {
    target: { value: STAFF },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'Cohort version ID' }), {
    target: { value: COHORT_VERSION },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'Subject code' }), {
    target: { value: overrides.subject ?? 'MTH' },
  });
  fireEvent.change(screen.getByLabelText('First day'), {
    target: { value: overrides.from ?? '2027-01-11' },
  });
  if (overrides.to !== undefined) {
    fireEvent.change(screen.getByLabelText(/Last day/), { target: { value: overrides.to } });
  }
}

const row = {
  id: 'a-1',
  assignment_key: KEY,
  version_no: 1,
  staff_id: STAFF,
  cohort_version_id: COHORT_VERSION,
  subject_code: 'MTH',
  effective_from: '2027-01-11',
  effective_to: null,
  status: 'published',
  published_at: '2027-01-01T00:00:00.000Z',
};

describe('BP-ACADEMIC-ASSIGNMENT-001 staff assignments screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockResolvedValue({ data: { items: [], total: 0, page: 1, limit: 100 } });
  });

  it('creates an open-ended assignment without sending an end date', async () => {
    post.mockResolvedValueOnce({ data: row });
    renderPage();
    fillAssignment();
    fireEvent.click(screen.getByRole('button', { name: 'Save assignment' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Assignment version 1 saved for 2027-01-11.'
    );
    const body = post.mock.calls[0][1];
    expect(post.mock.calls[0][0]).toBe('/academic-versions/assignments');
    expect(body).toEqual({
      intent_id: expect.any(String),
      organization_id: 'org-1',
      staff_id: STAFF,
      cohort_version_id: COHORT_VERSION,
      subject_code: 'MTH',
      effective_from: '2027-01-11',
    });
    expect(body).not.toHaveProperty('effective_to');
  });

  it('changes an existing assignment through its version route, not by creating a second one', async () => {
    post.mockResolvedValueOnce({ data: { ...row, version_no: 2, effective_to: '2027-07-30' } });
    renderPage();
    fillAssignment({ to: '2027-07-30' });
    fireEvent.change(screen.getByRole('textbox', { name: /Existing assignment key/ }), {
      target: { value: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save assignment' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe(`/academic-versions/assignments/${KEY}/versions`);
    expect(post.mock.calls[0][1]).toEqual(expect.objectContaining({ effective_to: '2027-07-30' }));
  });

  it('refuses a last day before the first day in plain words and sends nothing', () => {
    renderPage();
    fillAssignment({ from: '2027-07-01', to: '2027-06-01' });
    expect(screen.getByRole('alert')).toHaveTextContent('The last day is before the first day.');
    expect(screen.getByRole('button', { name: 'Save assignment' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the backend refusal code for an overlapping assignment', async () => {
    post.mockRejectedValueOnce({
      response: { data: { error: { code: 'academic.assignment_overlap' } } },
    });
    renderPage();
    fillAssignment();
    fireEvent.click(screen.getByRole('button', { name: 'Save assignment' }));
    expect(await screen.findByRole('status')).toHaveTextContent('academic.assignment_overlap');
  });

  it('lists the assignment history with each version’s effective range', async () => {
    get.mockResolvedValue({
      data: {
        items: [
          { ...row, version_no: 2, effective_to: '2027-07-30' },
          { ...row, id: 'a-0', version_no: 1 },
        ],
        total: 2,
        page: 1,
        limit: 100,
      },
    });
    renderPage();
    fireEvent.change(screen.getByRole('textbox', { name: /Existing assignment key/ }), {
      target: { value: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Show history' }));
    const table = await screen.findByRole('table', { name: 'Assignment versions' });
    expect(within(table).getByText('2027-07-30')).toBeInTheDocument();
    expect(within(table).getByText('Open-ended')).toBeInTheDocument();
  });

  it('validates the staff, cohort version and assignment key shapes before sending', () => {
    const base = {
      staffId: STAFF,
      cohortVersionId: COHORT_VERSION,
      subjectCode: 'MTH',
      effectiveFrom: '2027-01-11',
      effectiveTo: '',
    };
    expect(assignmentFormProblem({ ...base, staffId: 'nope' })).toMatch(/staff member/);
    expect(assignmentFormProblem({ ...base, cohortVersionId: '' })).toMatch(/cohort version/);
    expect(assignmentFormProblem({ ...base, subjectCode: '' })).toMatch(/subject code/);
    expect(assignmentFormProblem({ ...base, effectiveFrom: '' })).toMatch(/first day/);
    expect(assignmentFormProblem(base)).toBeNull();
  });
});
