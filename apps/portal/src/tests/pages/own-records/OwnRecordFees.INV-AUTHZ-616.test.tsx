/**
 * INV-AUTHZ-616 / feature 30 FR-100: the own-record fee screens show what the
 * server answers, name no learner but a picked child of its list, and say
 * plainly when the server refuses (ended link, support session, other school).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ChildFeesViewPage from '@/pages/own-records/ChildFeesViewPage';
import MyFeesPage from '@/pages/own-records/MyFeesPage';

const state = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

const invoice = {
  id: 'i1', invoice_number: 'INV-1', issue_date: '2026-03-01', due_date: '2026-03-31',
  status: 'sent', currency: 'KES', total_amount: '100.00', amount_paid: '40.00',
};
const child = (id: string, name: string) => ({ id, display_name: name, admission_number: `A-${id}` });
const page = (items: unknown[], next: string | null = null) => ({ data: { items, next_cursor: next } });
const refused = () => Promise.reject(Object.assign(new Error('403'), { response: { status: 403 } }));

const show = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
const asked = () => state.get.mock.calls.map(([url]) => url as string);

beforeEach(() => {
  state.get.mockReset();
});

describe('MyFeesPage', () => {
  it('lists own invoices with the balance, 25 a page, and loads the next page on request', async () => {
    state.get.mockImplementation(async (url: string, config: { params: { after?: string } }) => {
      if (url.endsWith('/payments')) return page([]);
      return config.params.after
        ? page([{ ...invoice, id: 'i2', invoice_number: 'INV-2' }])
        : page([invoice], 'i1');
    });
    show(<MyFeesPage />);
    const table = await screen.findByRole('table', { name: 'Invoices' });
    expect(within(table).getByText('INV-1')).toBeInTheDocument();
    expect(within(table).getByText(/60/)).toBeInTheDocument();
    expect(await screen.findByText('No payments are recorded.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more invoices' }));
    expect(await screen.findByText('INV-2')).toBeInTheDocument();
    expect(state.get).toHaveBeenCalledWith('/own-records/fees/invoices', { params: { limit: 25 } });
    expect(state.get).toHaveBeenCalledWith('/own-records/fees/invoices', { params: { after: 'i1', limit: 25 } });
  });

  it('shows no figures when the server refuses', async () => {
    state.get.mockImplementation(refused);
    show(<MyFeesPage />);
    await waitFor(() => expect(screen.getAllByText('These records are not available to you.')).toHaveLength(2));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('offers a retry on another failure', async () => {
    state.get.mockRejectedValue(new Error('down'));
    show(<MyFeesPage />);
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(2));
  });
});

describe('ChildFeesViewPage', () => {
  it('reads no fees until a child of the server list is picked', async () => {
    state.get.mockImplementation(async (url: string) =>
      url === '/own-records/children' ? page([child('c1', 'Ada'), child('c2', 'Ben')]) : page([]),
    );
    show(<ChildFeesViewPage />);
    const picker = await screen.findByRole('combobox', { name: 'Child' });
    expect(asked()).toEqual(['/own-records/children']);
    expect(state.get).toHaveBeenCalledWith('/own-records/children', { params: { limit: 100 } });
    fireEvent.mouseDown(picker);
    fireEvent.click(screen.getByRole('option', { name: 'Ben (A-c2)' }));
    await waitFor(() => expect(asked()).toContain('/own-records/children/c2/invoices'));
    expect(asked().filter((url) => url.includes('/c1/'))).toEqual([]);
  });

  it('says so when no child is linked, and asks for no records', async () => {
    state.get.mockResolvedValue(page([]));
    show(<ChildFeesViewPage />);
    expect(await screen.findByText('No child is linked to your account.')).toBeInTheDocument();
    expect(asked()).toEqual(['/own-records/children']);
  });

  it('shows nothing of any child when the server refuses', async () => {
    state.get.mockImplementation(refused);
    show(<ChildFeesViewPage />);
    expect(await screen.findByText('These records are not available to you.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
