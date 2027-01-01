/**
 * b0101 (J090, J122, J123, J164): every reference is picked from a server list,
 * one intent is kept for one content until it is confirmed, and the diet screen
 * shows the limit alone. The transport is stubbed.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), school: 'school-1' }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: api.get, post: api.post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => api.school }),
}));

import { DutyAssignmentScreen } from '@/components/duty-assignments/DutyAssignmentScreen';
import DietLimitsPage from '@/pages/parent/DietLimitsPage';

const page = (data: unknown[]) => ({ data, meta: { hasMore: false, nextCursor: null } });
const mount = (node: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {node}
    </QueryClientProvider>
  );

async function pick(label: RegExp, option: string) {
  const box = await screen.findByRole('combobox', { name: label });
  await waitFor(() => expect(box).not.toHaveAttribute('aria-disabled', 'true'));
  fireEvent.mouseDown(box);
  fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.school = 'school-1';
});

describe('the duty assignment screen', () => {
  beforeEach(() => {
    api.get.mockImplementation(async (url: string, config: { params: { kind?: string } }) => {
      if (url.endsWith('/options'))
        return page([
          config.params.kind === 'dormitory'
            ? { id: 'd1', value: 'dorm-1', label: 'North house' }
            : { id: 's1', value: 'user-1', label: 'Ada One (S-1)' },
        ]);
      return page([]);
    });
  });

  it('gives a duty from picked references and keeps one intent through a refusal', async () => {
    api.post.mockRejectedValueOnce({
      response: { status: 403, data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } } },
    });
    api.post.mockResolvedValue({});
    mount(<DutyAssignmentScreen area="welfare" />);
    await pick(/Dormitory/, 'North house');
    await pick(/Staff member/, 'Ada One (S-1)');
    await pick(/Duty/, 'Read welfare');
    fireEvent.change(screen.getByLabelText(/Starts on/), { target: { value: '2027-01-02' } });
    for (const label of [/Reason/, /Evidence reference/, /Where the evidence/])
      fireEvent.change(screen.getByRole('textbox', { name: label }), {
        target: { value: 'paper 1' },
      });

    const save = screen.getByRole('button', { name: 'Save decision' });
    fireEvent.click(save);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await screen.findByText('Decision saved.');

    const [first, second] = api.post.mock.calls;
    expect(first[0]).toBe('/boarding/schools/school-1/welfare-assignments/decisions');
    expect(first[1]).toMatchObject({
      dormitory_id: 'dorm-1',
      staff_user_id: 'user-1',
      capability: 'WELFARE_READ',
    });
    expect(second[1]).toEqual(first[1]);
    expect(second[2]).toEqual(first[2]);
  });

  it('keeps the intent through a lost answer and an undone edit, and drops the other school', async () => {
    api.post.mockRejectedValue(new Error('lost'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const node = () => (
      <QueryClientProvider client={client}>
        <DutyAssignmentScreen area="welfare" />
      </QueryClientProvider>
    );
    const view = render(node());
    await pick(/Dormitory/, 'North house');
    await pick(/Staff member/, 'Ada One (S-1)');
    await pick(/Duty/, 'Read welfare');
    fireEvent.change(screen.getByLabelText(/Starts on/), { target: { value: '2027-01-02' } });
    const type = (label: RegExp, value: string) =>
      fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } });
    for (const label of [/Reason/, /Evidence reference/, /Where the evidence/])
      type(label, 'paper 1');
    const send = async (count: number) => {
      const save = screen.getByRole('button', { name: 'Save decision' });
      await waitFor(() => expect(save).toBeEnabled());
      fireEvent.click(save);
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
    };
    await send(1);
    await send(2);
    type(/Reason/, 'paper 2');
    await send(3);
    type(/Reason/, 'paper 1');
    await send(4);
    const [first, lost, edited, undone] = api.post.mock.calls;
    expect(lost[2]).toEqual(first[2]);
    expect(edited[2]).not.toEqual(first[2]);
    expect(undone.slice(1)).toEqual(first.slice(1));

    api.school = 'school-2';
    api.get.mockClear();
    view.rerender(node());
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    for (const [url] of api.get.mock.calls) expect(url).toContain('/schools/school-2/');
    expect(screen.getByLabelText(/Starts on/)).toHaveValue('');
  });

  it('ends a decision shown by name in the history', async () => {
    api.get.mockImplementation(async () =>
      page([
        {
          id: 'a1',
          who_name: 'Ada One',
          where_name: 'North house',
          dormitory_id: 'dorm-1',
          staff_user_id: 'user-1',
          capability: 'BOARDING_PLACE',
          effective_from: '2026-01-01',
          effective_to: null,
          ending_at: null,
          prior_id: null,
        },
      ])
    );
    mount(<DutyAssignmentScreen area="placement" />);
    await screen.findByText('Ada One: North house, Place learners');
    fireEvent.click(screen.getByRole('button', { name: 'End' }));
    expect(screen.getByRole('heading', { name: 'End an assignment' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Dormitory/ })).not.toBeInTheDocument();
  });

  it('says so when the history cannot be read', async () => {
    api.get.mockRejectedValue(new Error('down'));
    mount(<DutyAssignmentScreen area="staff" />);
    await screen.findByText('Could not load the history.');
    expect(screen.queryByText('No decisions yet.')).not.toBeInTheDocument();
  });
});

describe('the diet limits screen', () => {
  it('shows the limit of a picked child and declares another', async () => {
    api.get.mockImplementation(async (url: string) =>
      url.endsWith('/learners')
        ? page([{ id: 'learner-1', name: 'Kid One' }])
        : {
            data: {
              items: [
                {
                  id: 'l1',
                  learner_id: 'learner-1',
                  diet_limit: 'No pork',
                  declared_at: '2027-01-01T00:00:00Z',
                  withdrawn_at: null,
                  declared_by_me: true,
                },
              ],
              next_cursor: null,
            },
          }
    );
    api.post.mockResolvedValue({});
    mount(<DietLimitsPage />);
    await screen.findByText('No pork');
    fireEvent.change(screen.getByRole('textbox', { name: /Must not be served/ }), {
      target: { value: 'No nuts' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save limit' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][1]).toMatchObject({
      learner_id: 'learner-1',
      diet_limit: 'No nuts',
    });
  });
});
