/** feature-47 CO-4 and CO-5 (J174): ledger minor digits, and what the approver sees. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatMinor, toMinorUnits } from '@/components/governed/values';
import { CostOwnerTab } from '../CostOwnerTab';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));

const request = (currency: string, amountMinor: string) => ({
  id: 'r1',
  operation: 'COST_REQUEST',
  version: 1,
  reason: 'term budget',
  createdAt: '2026-12-01T00:00:00.000Z',
  values: {
    purpose: 'EVENT_REMINDER', channel: 'SMS', budgetReference: 'budget line 12',
    amountMinor, currency, expiresAt: null,
  },
});

const show = (rows: unknown[]) => {
  state.get.mockResolvedValue({ data: { data: rows, nextCursor: null } });
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CostOwnerTab mayRequest />
    </QueryClientProvider>,
  );
};

/** Fills the request dialog and returns it. */
const fill = async (currency: string, amount: string) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Request approval' }));
  const dialog = screen.getByRole('dialog');
  const choose = async (label: RegExp, option: string) => {
    await user.click(within(dialog).getByRole('combobox', { name: label }));
    await user.click(screen.getByRole('option', { name: option }));
  };
  await choose(/Purpose/, 'EVENT_REMINDER');
  await choose(/Channel/, 'SMS');
  await choose(/Currency/, currency);
  for (const [label, value] of [
    [/Budget reference/, 'budget line 12'], [/Amount/, amount], [/Reason/, 'term'],
    [/Evidence reference/, 'minute 4'], [/Provenance/, 'meeting'],
  ] as const) {
    await user.type(within(dialog).getByRole('textbox', { name: label }), value);
  }
  await user.click(within(dialog).getByRole('button', { name: 'Send request' }));
  return dialog;
};

beforeEach(() => {
  state.get.mockReset();
  state.post.mockReset().mockResolvedValue({ data: {} });
});

describe('cost-owner money uses the ledger exponent table', () => {
  it.each(['MGA', 'SOS'])('converts and shows %s with 2 minor digits', (currency) => {
    expect(toMinorUnits('2500.50', currency)).toBe('250050');
    expect(formatMinor('250050', currency)).toBe(`${currency} 2500.50`);
  });

  it('refuses a currency the ledger does not list and guesses no scale', () => {
    expect(toMinorUnits('2500', 'XXX')).toBeNull();
    expect(formatMinor('2500', 'XXX')).toBe('2500 minor units of XXX');
  });

  it('sends MGA from the screen as hundredths', async () => {
    show([]);
    await fill('MGA', '2500');
    await vi.waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][1]).toMatchObject({ currency: 'MGA', amountMinor: '250000' });
  });

  it('sends nothing for an amount the currency cannot hold, and says why', async () => {
    show([]);
    const dialog = await fill('KES', '10.555');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Check the amount');
    expect(state.post).not.toHaveBeenCalled();
  });

  it('shows the approver the amount, budget reference and expiry', async () => {
    show([request('SOS', '250000')]);
    expect(
      await screen.findByText('SOS 2500.00, budget budget line 12, no expiry'),
    ).toBeInTheDocument();
  });
});
