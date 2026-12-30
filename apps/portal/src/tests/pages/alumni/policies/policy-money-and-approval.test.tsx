/**
 * J173/J174 alumni policy screens: cost-owner money uses the ledger minor-unit
 * table (ledger BM-293), a refused amount sends nothing, and the approver sees
 * every value before approving. The backend transport is faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatMinor, toMinorUnits } from '@/components/governed/values';
import AlumniPoliciesPage from '@/pages/alumni/policies/AlumniPoliciesPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({
    status: 'ready',
    admitted: new Set(['alumni.cost_owner.request']),
  }),
}));

const EXPIRES = '2027-03-01T09:30:00.000Z';
const FROM = '2027-01-10T06:00:00.000Z';
const UNTIL = '2027-06-30T06:00:00.000Z';

const receipt = (operation: string, values: Record<string, unknown>) => ({
  id: `${operation}-1`, operation, version: 1, values,
  reason: 'term budget', createdAt: '2026-12-29T00:00:00.000Z',
});

const serve = (...rows: unknown[]) =>
  api.get.mockResolvedValue({ data: { data: rows, nextCursor: null } });

const costRequest = (values: Record<string, unknown>) =>
  receipt('COST_REQUEST', {
    purpose: 'NEWSLETTER', channel: 'SMS', budgetReference: 'budget line 12',
    amountMinor: '10000', currency: 'SOS', expiresAt: null, ...values,
  });

async function openTab(name: string) {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AlumniPoliciesPage />
    </QueryClientProvider>,
  );
  await user.click(screen.getByRole('tab', { name }));
  return user;
}

async function sendRequest(currency: string, amount: string) {
  const user = await openTab('Cost owner');
  await user.click(screen.getByRole('button', { name: 'Request approval' }));
  await user.click(screen.getByRole('combobox', { name: /Purpose/ }));
  await user.click(screen.getByRole('option', { name: 'NEWSLETTER' }));
  await user.click(screen.getByRole('combobox', { name: /Channel/ }));
  await user.click(screen.getByRole('option', { name: 'SMS' }));
  const fill = async (label: RegExp, text: string) =>
    user.type(screen.getByRole('textbox', { name: label }), text);
  await fill(/Budget reference/, 'budget line 12');
  await fill(/Currency/, currency);
  await fill(/^Amount/, amount);
  await fill(/Reason/, 'r');
  await fill(/Evidence reference/, 'e');
  await fill(/Provenance/, 'p');
  await user.click(screen.getByRole('button', { name: 'Send request' }));
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.post.mockResolvedValue({ data: {} });
  serve();
});

describe('minor units come from the ledger table', () => {
  it.each([
    ['SOS', '10000', 'SOS 100.00'],
    ['MGA', '10000', 'MGA 100.00'],
    ['UGX', '100', 'UGX 100'],
    ['TND', '100000', 'TND 100.000'],
  ])('%s', (currency, minor, shown) => {
    expect(toMinorUnits('100', currency)).toBe(minor);
    expect(formatMinor(minor, currency)).toBe(shown);
  });

  it('refuses a currency outside the table', () => {
    expect(toMinorUnits('100', 'JPY')).toBeNull();
    expect(formatMinor('100', 'JPY')).toBe('Amount unavailable');
  });
});

describe('cost-owner request', () => {
  it('sends SOS in ledger minor units', async () => {
    await sendRequest('SOS', '100');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][1]).toMatchObject({ currency: 'SOS', amountMinor: '10000' });
  });

  it.each([
    ['a currency outside the table', 'JPY', '100', 'JPY is not a supported currency'],
    ['too many decimal places', 'UGX', '1.5', 'at most 0 decimal places'],
    ['text that is not an amount', 'KES', '1,000', 'at most 2 decimal places'],
  ])('sends nothing for %s', async (_name, currency, amount, message) => {
    await sendRequest(currency, amount);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('alert')).toHaveTextContent('Nothing was sent');
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('the approver sees every value before approving', () => {
  it('shows the budget reference and expiry beside Approve', async () => {
    serve(costRequest({ expiresAt: EXPIRES }));
    await openTab('Cost owner');
    expect(await screen.findByText(/SOS 100\.00/)).toHaveTextContent(
      `budget line 12, expires ${new Date(EXPIRES).toLocaleString()}`,
    );
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });

  it('says when a request has no expiry', async () => {
    serve(costRequest({}));
    await openTab('Cost owner');
    expect(await screen.findByText(/SOS 100\.00/)).toHaveTextContent('budget line 12, no expiry');
  });

  it.each([
    [UNTIL, `until ${new Date(UNTIL).toLocaleString()}`],
    [null, 'no end date'],
  ])('shows the quiet-hours effective dates (end %s)', async (effectiveUntil, end) => {
    serve(receipt('QUIET_PROPOSE', {
      timezone: 'Africa/Nairobi', startMinute: 1200, endMinute: 360,
      effectiveFrom: FROM, effectiveUntil,
    }));
    await openTab('Quiet hours');
    expect(await screen.findByText(/20:00 to 06:00/)).toHaveTextContent(
      `effective ${new Date(FROM).toLocaleString()}, ${end}`,
    );
    expect(screen.getByRole('button', { name: 'Publish as approver' })).toBeInTheDocument();
  });

  it('shows the disclosure end date beside Publish', async () => {
    serve(receipt('DIRECTORY_PROPOSE', { minCohort: 10, effectiveFrom: FROM, effectiveUntil: UNTIL }));
    await openTab('Directory disclosure');
    expect(await screen.findByText(/Minimum cohort 10/)).toHaveTextContent(
      `effective ${new Date(FROM).toLocaleString()}, until ${new Date(UNTIL).toLocaleString()}`,
    );
  });
});
