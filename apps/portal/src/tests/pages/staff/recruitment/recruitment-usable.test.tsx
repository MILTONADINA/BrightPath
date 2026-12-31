import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import type { ReactElement } from 'react';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md FR-019 (two-person policy publish),
// FR-020 (reviewers chosen by name), FR-021 (HR records an application).

const { get, post, patch } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, patch } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'me' }, profile: { id: 'me', tenant_id: 't1' }, getCurrentOrganizationId: () => 'school-a' }),
}));

import RecruitmentPolicy from '@/pages/staff/recruitment/RecruitmentPolicy';
import RequisitionPublish from '@/pages/staff/recruitment/RequisitionPublish';
import ApplicantInbox from '@/pages/staff/recruitment/ApplicantInbox';

const policy = (id: string, drafter: string) => ({
  id, organization_id: 'school-a', version_no: 1, policy_reference: `Policy ${id}`, status: 'draft',
  required_application_fields: ['full_name'], approved_at: null, approved_by_user_id: null, created_by_user_id: drafter,
});
const page = (data: unknown[]) => ({ data: { data, has_more: false, next_after: null, meta: { hasMore: false, nextCursor: null } } });
const REQUISITION = { id: 'req-1', purpose: 'Mathematics teacher', version_no: 1, revision: 1, status: 'published', essential_criteria: [], missing: [] };

function mockReads(policies: unknown[] = []) {
  get.mockImplementation((url: string) => {
    if (url === '/recruitment/policies') return Promise.resolve(page(policies));
    if (url === '/recruitment/requisitions') return Promise.resolve(page([REQUISITION]));
    if (url === '/recruitment/requisitions/req-1/applications') return Promise.resolve(page([]));
    if (url === '/recruitment/schools/school-a/staff-options') {
      return Promise.resolve(page([{ user_id: 'u-9', name: 'Grace Wanjiru', designation: 'Head of Maths', department: 'Sciences' }]));
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage(element: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter>{element}</MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  patch.mockReset();
  mockReads();
});

describe('FR-019 recruitment policy screen', () => {
  it('FR-019 drafts a policy with the chosen minimum fields', async () => {
    post.mockResolvedValue({ data: policy('p1', 'me') });
    renderPage(<RecruitmentPolicy />);
    fireEvent.change(await screen.findByLabelText('Approved policy reference'), { target: { value: 'Board minute 12' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Full name' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save policy draft' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/policies');
    expect(post.mock.calls[0][1]).toMatchObject({
      organization_id: 'school-a', policy_reference: 'Board minute 12', required_application_fields: ['full_name'],
    });
  });

  it('FR-019 does not offer publication to the drafter and publishes another person’s draft', async () => {
    mockReads([policy('mine', 'me'), policy('theirs', 'other')]);
    post.mockResolvedValue({ data: policy('theirs', 'other') });
    renderPage(<RecruitmentPolicy />);
    expect(await screen.findByRole('button', { name: 'Publish Policy mine' })).toBeDisabled();
    expect(screen.getByText('Another person publishes the policy you drafted.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish Policy theirs' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/policies/theirs/publish');
  });

  it('FR-019 never shows a failed read as an empty list', async () => {
    get.mockRejectedValue({ response: { status: 500, data: { error: { code: 'INTERNAL.ERROR', message: 'boom' } } } });
    renderPage(<RecruitmentPolicy />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('No policy versions yet.')).toBeNull();
  });
});

describe('FR-020 reviewers by name', () => {
  it('FR-020 sends the chosen person’s id and offers no typed id field', async () => {
    post.mockResolvedValue({ data: { id: 'req-2' } });
    renderPage(<RequisitionPublish />);
    fireEvent.click(await screen.findByRole('button', { name: 'New requisition' }));
    expect(screen.queryByLabelText(/user ids/)).toBeNull();
    await userEvent.click(await screen.findByLabelText('Reviewers'));
    fireEvent.click(await screen.findByRole('option', { name: 'Grace Wanjiru, Head of Maths, Sciences' }));
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'No one has a conflict to declare' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ reviewer_ids: ['u-9'], conflict_declarations: [] });
    expect(get).toHaveBeenCalledWith('/recruitment/schools/school-a/staff-options', { params: { limit: 100 } });
  });
});

describe('FR-021 HR records an application', () => {
  it('FR-021 records an application against the chosen requisition, with no file field', async () => {
    post.mockResolvedValue({ data: { id: 'app-9' } });
    renderPage(<ApplicantInbox />);
    await userEvent.click(await screen.findByLabelText('Requisition'));
    fireEvent.click(await screen.findByRole('option', { name: /Mathematics teacher/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Record an application' }));
    const form = screen.getByRole('form', { name: 'Application intake' });
    expect(within(form).queryByLabelText(/file|CV/i)).toBeNull();
    fireEvent.change(within(form).getByLabelText('Full name'), { target: { value: 'Applicant One' } });
    fireEvent.change(within(form).getByLabelText('Contact email'), { target: { value: 'one@example.test' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save application' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/requisitions/req-1/applications');
    expect(post.mock.calls[0][1].fields).toEqual({ full_name: 'Applicant One', contact_email: 'one@example.test' });
  });
});
