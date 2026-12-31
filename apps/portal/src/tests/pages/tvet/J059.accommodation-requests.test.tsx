/** Feature 91 FR-023: accommodation requests, picked from lists, approved by a second person. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SCHOOL = '70000000-0000-4000-8000-000000000001';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const admitted = vi.hoisted(() => ({ ids: new Set<string>() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({
    status: 'ready',
    admitted: admitted.ids,
    fetchedAtMs: Date.now(),
  }),
}));

import AccommodationRequestsPage from '@/pages/tvet/accommodations/AccommodationRequestsPage';
import { AssignedAdjustments } from '@/pages/tvet/accommodations/AssignedAdjustments';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';

const REASON = 'Has a hearing impairment';
const row = {
  id: 'r1',
  student_id: 's1',
  student_name: 'Amina Otieno',
  unit_version_id: 'u1',
  unit_key: 'WELD-1',
  accommodation_key: 'oral-alt',
  approved: false,
  entered_by_you: false,
  created_at: '2026-12-01T00:00:00.000Z',
};
const page = (data: unknown[]) => ({
  data: { data, pagination: 'LIVE_KEYSET', meta: { limit: 25, hasMore: false, nextCursor: null } },
});
const answers: Record<string, () => Promise<unknown>> = {};
const clients: QueryClient[] = [];

beforeEach(() => {
  vi.resetAllMocks();
  admitted.ids = new Set(['tvet.competency.accommodation.approve']);
  Object.assign(answers, {
    '/tvet/accommodation-requests': async () => page([row]),
    '/tvet/accommodation-requests/r1': async () => ({ data: { ...row, reason: REASON } }),
    '/tvet/accommodation-choices/learners': async () =>
      page([{ id: 's1', admission_number: 'A-1', name: 'Amina Otieno' }]),
    '/tvet/accommodation-choices/unit-versions': async () =>
      page([
        {
          id: 'u1',
          unit_key: 'WELD-1',
          version_no: 2,
          adjustments: [{ key: 'oral-alt', component: 'theory', evidence_form: 'oral' }],
        },
      ]),
  });
  api.get.mockImplementation((url: string) => answers[url]());
  api.post.mockResolvedValue({ data: {} });
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
});

function mount(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
  return userEvent.setup();
}

describe('FR-023 accommodation requests screen', () => {
  it('lists requests without a reason and shows it only when one is opened', async () => {
    const user = mount(<AccommodationRequestsPage />);
    expect(await screen.findByText('Amina Otieno')).toBeInTheDocument();
    expect(screen.queryByText(REASON)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View request of Amina Otieno' }));
    expect(await screen.findByText(REASON)).toBeInTheDocument();
  });

  it('never shows a failed read as an empty list', async () => {
    answers['/tvet/accommodation-requests'] = () => Promise.reject(new Error('down'));
    mount(<AccommodationRequestsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No accommodation requests yet.')).not.toBeInTheDocument();
  });

  it('a second person approves with a reference', async () => {
    const user = mount(<AccommodationRequestsPage />);
    await user.click(await screen.findByRole('button', { name: 'View request of Amina Otieno' }));
    await user.type(await screen.findByLabelText(/Approval reference/), 'AR-1');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][0]).toBe('/tvet/accommodation-requests/r1/approval');
    expect(api.post.mock.calls[0][1]).toMatchObject({
      organization_id: SCHOOL,
      approval_reference: 'AR-1',
    });
  });

  it('offers no approval of one’s own request, and none to a reader', async () => {
    answers['/tvet/accommodation-requests/r1'] = async () => ({
      data: { ...row, entered_by_you: true, reason: REASON },
    });
    const user = mount(<AccommodationRequestsPage />);
    await user.click(await screen.findByRole('button', { name: 'View request of Amina Otieno' }));
    expect(await screen.findByText(/A different person must approve/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    cleanup();
    admitted.ids = new Set(['tvet.accommodation.read']);
    mount(<AccommodationRequestsPage />);
    await screen.findByText('Amina Otieno');
    expect(screen.queryByRole('button', { name: 'New request' })).not.toBeInTheDocument();
  });

  it('enters a request from picked learner, unit version and adjustment', async () => {
    const user = mount(<AccommodationRequestsPage />);
    await user.click(await screen.findByRole('button', { name: 'New request' }));
    await user.click(await screen.findByRole('combobox', { name: 'Learner' }));
    await user.click(await screen.findByRole('option', { name: /Amina Otieno/ }));
    await user.click(screen.getByRole('combobox', { name: /Unit version/ }));
    await user.click(await screen.findByRole('option', { name: /WELD-1/ }));
    await user.click(screen.getByRole('combobox', { name: /Adjustment/ }));
    await user.click(await screen.findByRole('option', { name: /oral-alt/ }));
    await user.type(screen.getByRole('textbox', { name: /Reason/ }), REASON);
    await user.click(screen.getByRole('button', { name: 'Save request' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][0]).toBe('/tvet/accommodation-requests');
    expect(api.post.mock.calls[0][1]).toMatchObject({
      organization_id: SCHOOL,
      student_id: 's1',
      unit_version_id: 'u1',
      accommodation_key: 'oral-alt',
      reason: REASON,
    });
  });

  it('shows the assigned assessor the approved adjustment only', async () => {
    answers['/tvet/accommodation-assigned'] = async () => ({
      data: { data: [{ id: 'a1', accommodation_key: 'oral-alt', reason: REASON }] },
    });
    mount(<AssignedAdjustments organizationId={SCHOOL} attemptId="t1" />);
    expect(await screen.findByText('oral-alt')).toBeInTheDocument();
    expect(screen.queryByText(REASON)).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/tvet/accommodation-assigned', {
      params: { organization_id: SCHOOL, attempt_id: 't1' },
    });
  });

  it('puts the screen in the menu of a holder of either grant only', () => {
    const offered = (ids: string[]) =>
      filterNavigation(
        buildNavigationItems(() => true, 'test'),
        { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
        { mode: 'test' }
      ).items.map((item) => item.href);
    expect(offered(['tvet.accommodation.read'])).toContain('/tvet/accommodations');
    expect(offered(['tvet.competency.accommodation.approve'])).toContain('/tvet/accommodations');
    expect(offered(['tvet.certification_rule.read'])).not.toContain('/tvet/accommodations');
  });
});
