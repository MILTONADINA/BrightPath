import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/assetStockModel', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/assetStockModel')>(
    '@/lib/api/assetStockModel',
  );
  return {
    ...actual,
    fetchStockBalance: vi.fn(),
    fetchStockMovements: vi.fn(),
    fetchStockReservations: vi.fn(),
    fetchStockCounts: vi.fn(),
    fetchStockVariances: vi.fn(),
    recordStockCount: vi.fn(),
  };
});

import StockItemDetailPage from '@/pages/inventory/asset-stock/StockItemDetailPage';
import {
  fetchStockBalance,
  fetchStockCounts,
  fetchStockMovements,
  fetchStockVariances,
  recordStockCount,
} from '@/lib/api/assetStockModel';

const ITEM = '30000000-0000-4000-8000-000000000001';

function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/s/${ITEM}`]}>
        <Routes>
          <Route path="/s/:itemId" element={<StockItemDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const page = <T,>(items: T[]) => ({ item_id: ITEM, unit: 'box', items, next_cursor: null });

describe('US-59.4 stock is a ledger of signed movements (portal)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchStockBalance).mockResolvedValue({
      item_id: ITEM,
      unit: 'box',
      on_hand: '7',
      in_transit: '0',
      quarantined: '0',
      committed: '2',
      available: '5',
    });
    vi.mocked(fetchStockMovements).mockResolvedValue(
      page([
        {
          id: 'm1',
          movement_type: 'ISSUE',
          bucket: 'ON_HAND',
          quantity: '-3',
          unit: 'box',
          lot: null,
          serial: null,
          expiry: null,
          source_ref: null,
          destination_ref: null,
          approved_by: null,
          reason: 'class set',
          occurred_at: '2026-11-10T08:00:00Z',
        },
      ]),
    );
    vi.mocked(fetchStockCounts).mockResolvedValue(page([]));
    vi.mocked(fetchStockVariances).mockResolvedValue(
      page([{ id: 'v1', count_id: 'c1', variance_quantity: '2', unit: 'box', corrected: false, created_at: '2026-11-10T09:00:00Z' }]),
    );
  });

  it('shows on hand 7, committed 2 and available 5, each with its unit', async () => {
    wrap();
    expect(await screen.findByLabelText('7 box')).toBeTruthy();
    expect(screen.getByLabelText('5 box')).toBeTruthy();
    expect(screen.getAllByLabelText('2 box').length).toBeGreaterThan(0);
  });

  it('lists the signed movement ledger in its own tab', async () => {
    wrap();
    expect(await screen.findByLabelText('-3 box')).toBeTruthy();
    expect(screen.getByText('class set')).toBeTruthy();
  });

  it('counts and variances are a separate tab; an open variance is under investigation', async () => {
    wrap();
    fireEvent.click(await screen.findByRole('tab', { name: 'Counts & Variances' }));
    expect(await screen.findByText('Under investigation')).toBeTruthy();
    expect(screen.getByText('No counts recorded')).toBeTruthy();
  });

  it('"Record count" posts a count and never edits the balance', async () => {
    vi.mocked(recordStockCount).mockResolvedValue({});
    wrap();
    await screen.findByLabelText('7 box');
    fireEvent.click(screen.getByRole('button', { name: 'Record count' }));
    fireEvent.change(screen.getByLabelText(/Counted quantity/), { target: { value: '12' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Record count' }).at(-1) as HTMLElement);
    await vi.waitFor(() => expect(recordStockCount).toHaveBeenCalled());
    expect(vi.mocked(recordStockCount).mock.calls[0][0]).toMatchObject({
      itemId: ITEM,
      countedQuantity: '12',
      unit: 'box',
    });
    expect(screen.getByLabelText('7 box')).toBeTruthy();
  });

  it('an unknown item shows the not-found state by code', async () => {
    vi.mocked(fetchStockBalance).mockRejectedValue(
      Object.assign(new Error('x'), { response: { status: 404, data: { error: { code: 'STOCK.ITEM.NOT_FOUND' } } } }),
    );
    wrap();
    expect(await screen.findByText('We could not find this record at your school.')).toBeTruthy();
  });
});
