import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdditionalFees } from '@/pages/finance/collection/AdditionalFees';
import { ReplacementRefusal } from '@/pages/finance/collection/ReplacementRefusal';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const waiting = (mine: boolean) => ({
  id: id(7),
  school_name: 'North school',
  status: 'waiting',
  new_fee_name: 'Bus levy',
  old_fee_name: 'Lab levy',
  reason: 'A second levy',
  mine,
});
const list = (mine: boolean) =>
  api.get.mockResolvedValue({ data: { rows: [waiting(mine)], next_cursor: null } });
const showList = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdditionalFees />
    </QueryClientProvider>
  );

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
});

describe('FR-019.j an additional fee', () => {
  it('distinguishes identical fees at two schools', async () => {
    api.get.mockResolvedValue({ data: { rows: [waiting(false),
      { ...waiting(false), id: id(8), school_name: 'South school' }], next_cursor: null } });
    showList();
    expect(await screen.findByText(/North school/)).toBeInTheDocument();
    expect(screen.getByText(/South school/)).toBeInTheDocument();
  });

  it('keeps one intent per trimmed content through a lost answer and an undone edit', async () => {
    api.post.mockRejectedValue({ response: { status: 503, data: {} } });
    render(<ReplacementRefusal school={id(1)} year={id(2)} refusal={{
      item_id: id(9), new_fees: [{ kind: 'structure', id: id(3), name: 'Bus levy' }],
      old_fees: [{ kind: 'item', id: id(4), name: 'Lab levy' }],
    }} />);
    fireEvent.click(screen.getByRole('button', { name: 'This is an additional fee' }));
    const send = screen.getByRole('button', { name: 'Send for approval' });
    for (const reason of ['First reason', 'First reason ', 'Another reason', 'First reason']) {
      fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: reason } });
      fireEvent.click(send);
      await waitFor(() => expect(send).toBeEnabled());
    }
    const intents = api.post.mock.calls.map(([, , options]) => options.headers['Idempotency-Key']);
    expect(intents).toHaveLength(4);
    expect(intents[0]).toBe(intents[1]);
    expect(intents[0]).not.toBe(intents[2]);
    expect(intents[0]).toBe(intents[3]);
  });
  it('is drafted on a refused learner with a reason, and waits for approval', async () => {
    render(
      <ReplacementRefusal
        school={id(1)}
        year={id(2)}
        refusal={{
          item_id: id(9),
          new_fees: [{ kind: 'structure', id: id(3), name: 'Bus levy' }],
          old_fees: [{ kind: 'item', id: id(4), name: 'Lab levy' }],
        }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'This is an additional fee' }));
    const dialog = within(screen.getByRole('dialog'));
    const send = dialog.getByRole('button', { name: 'Send for approval' });
    expect(send).toBeDisabled();
    fireEvent.change(dialog.getByRole('textbox', { name: 'Reason' }), {
      target: { value: 'A second levy' },
    });
    fireEvent.click(send);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/finance/fee-additions',
        {
          batch_item_id: id(9),
          academic_year_id: id(2),
          new_fee_kind: 'structure',
          new_fee_id: id(3),
          old_fee_kind: 'item',
          old_fee_id: id(4),
          reason: 'A second levy',
        },
        expect.anything()
      )
    );
    expect(await screen.findByText(/Sent for approval/)).toBeInTheDocument();
  });

  it('is approved by another person', async () => {
    list(false);
    showList();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `/finance/fee-additions/${id(7)}/approve`,
        {},
        expect.anything()
      )
    );
  });

  it('offers the drafter no approval, only withdrawal', async () => {
    list(true);
    showList();
    expect(await screen.findByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
});
