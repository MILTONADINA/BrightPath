/** J097: a person who holds only the grant completes each act on its page. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), held: new Set<string>() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: api.get, post: api.post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'person-1' }, getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: api.held }),
}));

import LeaveDecisionsPage from './LeaveDecisionsPage';
import LeavePolicyPage from './LeavePolicyPage';
import MyLeavePage from './MyLeavePage';

const show = (page: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const kinds = [
  {
    code: 'ANNUAL',
    category: 'ANNUAL',
    days_per_year: '21',
    notice_days: 7,
    half_days_allowed: false,
  },
];

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
  api.held.clear();
});

describe('J097 school leave screens', () => {
  it('shows a person without the grant no form and reads nothing', () => {
    show(<LeavePolicyPage />);
    expect(screen.getByText('This is not available to you.')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('publishes the reviewed draft of another person', async () => {
    api.held.add('employment.leave.policy.publish');
    api.get.mockResolvedValue({
      data: {
        published: null,
        draft: {
          id: 'draft-1',
          revision: 2,
          effective_from: '2027-01-01',
          kinds,
          drafted_by_you: false,
        },
      },
    });
    show(<LeavePolicyPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Publish draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/school-leave/policy/versions');
    expect(body).toMatchObject({ draft_id: 'draft-1', revision: 2 });
    expect(screen.queryByRole('button', { name: 'Draft a new policy' })).toBeNull();
  });

  it('keeps one intent for one draft through a lost answer', async () => {
    api.held.add('employment.leave.policy.draft');
    api.get.mockResolvedValue({ data: { published: null, draft: null } });
    api.post.mockRejectedValueOnce(new Error('lost'));
    show(<LeavePolicyPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Draft a new policy' }));
    const dialog = screen.getByRole('dialog');
    type(/Effective from/, '2027-01-01');
    type(/Kind code/, 'annual');
    type(/Category/, 'annual');
    type(/Days per year/, '21');
    const save = within(dialog).getByRole('button', { name: 'Save draft' });
    fireEvent.click(save);
    await within(dialog).findByRole('alert');
    fireEvent.click(save);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('says why no leave can be asked for without a policy', async () => {
    api.held.add('employment.leave.request');
    api.get.mockResolvedValue({
      data: { policy_published: false, balances: [], requests: [] },
    });
    show(<MyLeavePage />);
    expect(await screen.findByText(/has not published a leave policy/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ask for leave' })).toBeNull();
  });

  it('cancels own leave in the version shown', async () => {
    api.held.add('employment.leave.request');
    api.get.mockResolvedValue({
      data: {
        policy_published: true,
        balances: [],
        requests: [
          {
            id: 'r1',
            leave_type_code: 'ANNUAL',
            start_date: '2027-03-01',
            end_date: '2027-03-02',
            days: '2.00',
            state: 'REQUESTED',
            version: 1,
          },
        ],
      },
    });
    show(<MyLeavePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel leave' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/school-leave/requests/r1/cancel');
    expect(body).toMatchObject({ expected_version: 1 });
  });

  it('records a decision on a waiting request', async () => {
    api.held.add('employment.leave.decide');
    api.get.mockResolvedValue({
      data: {
        next_cursor: null,
        items: [
          {
            id: 'r1',
            leave_type_code: 'ANNUAL',
            start_date: '2027-03-01',
            end_date: '2027-03-02',
            days: '2.00',
            state: 'REQUESTED',
            version: 1,
            staff_name: 'Asha',
            reason: null,
            appeal_grounds: null,
          },
        ],
      },
    });
    show(<LeaveDecisionsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Decide' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Decision/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Approve' }));
    type(/Reason/, 'Cover arranged');
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/school-leave/requests/r1/decisions');
    expect(body).toMatchObject({ outcome: 'APPROVED', expected_version: 1 });
  });
});
