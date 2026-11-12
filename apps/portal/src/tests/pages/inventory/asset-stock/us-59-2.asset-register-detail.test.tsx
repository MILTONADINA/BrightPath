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
    fetchAssetRegister: vi.fn(),
    fetchCustodyHistory: vi.fn(),
    fetchAssetValuation: vi.fn(),
  };
});
vi.mock('@/lib/api/assets', () => ({ fetchAssetById: vi.fn() }));

import AssetRegisterPage from '@/pages/inventory/asset-stock/AssetRegisterPage';
import AssetDetailPage from '@/pages/inventory/asset-stock/AssetDetailPage';
import {
  fetchAssetRegister,
  fetchAssetValuation,
  fetchCustodyHistory,
} from '@/lib/api/assetStockModel';
import { fetchAssetById } from '@/lib/api/assets';

const ASSET = '80000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';

function wrap(ui: React.ReactElement, path = '/', route = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const denied = (code: string) =>
  Object.assign(new Error(code), { response: { status: 403, data: { error: { code } } } });

describe('US-59.2 asset identity, custody and value are derived (portal)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows state chips, the completeness banner and "Unknown - policy missing", with no total', async () => {
    vi.mocked(fetchAssetRegister).mockResolvedValue({
      items: [
        {
          id: ASSET,
          asset_code: 'D-1',
          asset_name: 'Desk',
          organization_id: SCHOOL,
          legal_owner_organization_id: SCHOOL,
          class_code: 'ORDINARY_FURNITURE',
          state: 'DISPOSED',
          purchase: { amount: '120.50', currency: 'ZAR' },
          valuation_status: 'POLICY_MISSING',
          custody_version: 1,
        },
      ],
      next_cursor: null,
      completeness: { returned: 1, total: 3 },
    });
    wrap(<AssetRegisterPage />);
    expect(await screen.findByText('DISPOSED')).toBeTruthy();
    expect(screen.getByText(/Showing 1 rows of 3/)).toBeTruthy();
    expect(screen.getByText('Unknown - policy missing')).toBeTruthy();
    expect(screen.getByText('120.50 ZAR')).toBeTruthy();
    expect(screen.queryByText(/total value/i)).toBeNull();
  });

  it('shows the empty state', async () => {
    vi.mocked(fetchAssetRegister).mockResolvedValue({
      items: [],
      next_cursor: null,
      completeness: { returned: 0, total: 0 },
    });
    wrap(<AssetRegisterPage />);
    expect(await screen.findByText('No assets registered')).toBeTruthy();
  });

  it('branches on the error code: a disabled class shows the denied state', async () => {
    vi.mocked(fetchAssetRegister).mockRejectedValue(denied('ASSET.CLASS.NOT_ENABLED'));
    wrap(<AssetRegisterPage />);
    expect(await screen.findByText('This class is not enabled for your school.')).toBeTruthy();
  });

  it('a generic failure offers retry', async () => {
    vi.mocked(fetchAssetRegister).mockRejectedValueOnce(new Error('network'));
    wrap(<AssetRegisterPage />);
    const retry = await screen.findByRole('button', { name: 'Retry' });
    vi.mocked(fetchAssetRegister).mockResolvedValue({
      items: [],
      next_cursor: null,
      completeness: { returned: 0, total: 0 },
    });
    fireEvent.click(retry);
    expect(await screen.findByText('No assets registered')).toBeTruthy();
  });

  it('asset detail keeps "Transfer custody" and "Request ownership transfer" as separate actions', async () => {
    vi.mocked(fetchAssetById).mockResolvedValue({
      id: ASSET,
      asset_name: 'Desk',
      asset_code: 'D-1',
      organization_id: SCHOOL,
      custody_version: 1,
    } as never);
    vi.mocked(fetchCustodyHistory).mockResolvedValue({
      asset_id: ASSET,
      legal_owner_organization_id: SCHOOL,
      items: [],
      next_cursor: null,
    });
    vi.mocked(fetchAssetValuation).mockResolvedValue({
      status: 'POLICY_MISSING',
      reason: 'ACCOUNTING_POLICY_UNAVAILABLE',
      asset_id: ASSET,
      as_of: '2026-11-12',
    });
    wrap(<AssetDetailPage />, `/a/${ASSET}`, '/a/:assetId');
    expect(await screen.findByRole('button', { name: 'Transfer custody' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Request ownership transfer' })).toBeTruthy();
    expect(screen.getByText(/This page works online only/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Valuation' }));
    expect(await screen.findByText('Unknown - policy missing')).toBeTruthy();
  });
});
