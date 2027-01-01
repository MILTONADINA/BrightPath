import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ProgrammeEnrolmentsPage from '@/pages/tertiary/ProgrammeEnrolmentsPage';
import AcademicPeriodsPage from '@/pages/tertiary/academic-periods/AcademicPeriodsPage';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school' }) }));
const show = (page: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {page}
  </QueryClientProvider>,
);
beforeEach(() => { vi.resetAllMocks(); });

it('J094-AC4 derives the calendar key and retains one intent after an undone edit', async () => {
  transport.get.mockImplementation(async (path: string) => ({ data: path === '/academic/years' ? {
    data: [{ id: 'year', name: '2027', start_date: '2027-01-01', end_date: '2027-12-31' }],
    meta: { hasMore: false, total: 1, limit: 100, nextCursor: null },
  } : { items: [], next_cursor: null } }));
  transport.post.mockRejectedValueOnce(new Error('Lost answer')).mockResolvedValue({ data: {} });
  show(<AcademicPeriodsPage />);
  expect(screen.queryByLabelText(/Period key/)).toBeNull();
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Academic year/ }));
  fireEvent.click(await screen.findByRole('option', { name: '2027' }));
  const name = screen.getByLabelText(/Period name/);
  fireEvent.change(name, { target: { value: 'First term ' } });
  const save = screen.getByRole('button', { name: 'Save draft' });
  fireEvent.click(save);
  await screen.findByRole('alert');
  fireEvent.change(name, { target: { value: 'Other term' } });
  fireEvent.change(name, { target: { value: 'First term' } });
  fireEvent.click(save);
  await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(2));
  expect(transport.post.mock.calls[0]).toEqual(['/tertiary/academic-periods/drafts', {
    intent_id: expect.any(String), organization_id: 'school', period_key: '2027-01-01-First term', base_version: 0,
  }]);
  expect(transport.post.mock.calls[1]).toEqual(transport.post.mock.calls[0]);
});

it('J094-AC1 sends the exact saved calendar for independent publication', async () => {
  const payload = { intent_id: 'intent-1', organization_id: 'school', period_key: 'S1', base_version: 1, model: 'semester', start_date: '2027-01-01' };
  transport.get.mockResolvedValue({ data: { items: [{ ...payload, payload }], next_cursor: null } });
  transport.post.mockResolvedValue({ data: {} });
  show(<AcademicPeriodsPage />);
  const publish = await screen.findByRole('button', { name: 'Publish' });
  fireEvent.click(publish);
  fireEvent.click(publish);
  await waitFor(() => expect(transport.post).toHaveBeenCalledWith('/tertiary/academic-periods/versions', payload));
  expect(await screen.findByText('Published.')).toBeInTheDocument();
  expect(transport.post).toHaveBeenCalledTimes(1);
});

it('BM-348-AC1 commits the selected learner and programme, then retries the allocated number without supplying one', async () => {
  const base = '/tertiary/enrolments';
  const offer = { case_id: 'case-1', learner_ref: 'learner-1', learner: 'Test Learner', programme: 'Test programme' };
  let committed = false;
  transport.get.mockImplementation(async (path: string) => ({ data: {
    data: path.endsWith('/offers') ? (committed ? [] : [offer]) : (committed ? [{ ...offer, enrolment_id: 'entry-1' }] : []),
    next_cursor: null,
  } }));
  transport.post.mockImplementation(async () => { committed = true; return { data: {} }; });
  show(<ProgrammeEnrolmentsPage />);
  expect(await screen.findByText('Test Learner Test programme')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Commit enrolment' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Allocate admission number' }));
  const intent = { organization_id: 'school', intent_id: expect.any(String) };
  await waitFor(() => expect(transport.post.mock.calls).toEqual([
    [base, { ...intent, case_id: offer.case_id, learner_ref: offer.learner_ref }],
    [`${base}/entry-1/admission-identifier`, intent],
  ]));
});
