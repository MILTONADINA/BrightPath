import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/types/database.types', () => ({}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table data-testid="table">{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ ...props }: any) => <div data-testid="skeleton" {...props} />,
}));

import { AssetList } from '@/components/admin/assets/AssetList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockAsset = {
  id: 'a1',
  asset_code: 'LAP-001',
  asset_name: 'Dell Laptop',
  asset_category_id: 'cat1',
  condition: 'good' as const,
  status: 'in_use' as const,
  location: 'IT Lab',
  current_value: 50000,
  tenant_id: 't1',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

describe('AssetList', () => {
  it('renders loading skeletons when isLoading is true', () => {
    const { getAllByTestId } = wrap(<AssetList isLoading={true} currency="NGN" />);
    expect(getAllByTestId('skeleton').length).toBe(5);
  });

  it('renders empty message when no assets', () => {
    const { getByText } = wrap(<AssetList assets={[]} isLoading={false} currency="NGN" />);
    expect(getByText(/No assets found/i)).toBeTruthy();
  });

  it('renders table when assets provided', () => {
    const { getByTestId } = wrap(<AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />);
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders asset code', () => {
    const { getByText } = wrap(<AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />);
    expect(getByText('LAP-001')).toBeTruthy();
  });

  it('renders asset name', () => {
    const { getByText } = wrap(<AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />);
    expect(getByText('Dell Laptop')).toBeTruthy();
  });

  it('renders condition badge', () => {
    const { getAllByTestId } = wrap(<AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />);
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('renders table headers', () => {
    const { getByText } = wrap(<AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />);
    expect(getByText('Asset Code')).toBeTruthy();
    expect(getByText('Name')).toBeTruthy();
    expect(getByText('Status')).toBeTruthy();
  });

  it('renders the value in the tenant currency', () => {
    const { getByText, queryByText } = wrap(
      <AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />,
    );
    expect(getByText('₦ 50,000')).toBeTruthy();
    expect(queryByText(/KES/)).toBeNull();
  });

  it('invokes onView when the View action is clicked', () => {
    const onView = vi.fn();
    const { getByLabelText } = wrap(
      <AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" onView={onView} />,
    );
    fireEvent.click(getByLabelText('View Dell Laptop'));
    expect(onView).toHaveBeenCalledWith(mockAsset);
  });

  it('invokes onEdit when the Edit action is clicked', () => {
    const onEdit = vi.fn();
    const { getByLabelText } = wrap(
      <AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" onEdit={onEdit} />,
    );
    fireEvent.click(getByLabelText('Edit Dell Laptop'));
    expect(onEdit).toHaveBeenCalledWith(mockAsset);
  });

  it('invokes onDelete when the Delete action is clicked', () => {
    const onDelete = vi.fn();
    const { getByLabelText } = wrap(
      <AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" onDelete={onDelete} />,
    );
    fireEvent.click(getByLabelText('Delete Dell Laptop'));
    expect(onDelete).toHaveBeenCalledWith(mockAsset);
  });

  it('does not throw when action callbacks are omitted', () => {
    const { getByLabelText } = wrap(
      <AssetList assets={[mockAsset as any]} isLoading={false} currency="NGN" />,
    );
    expect(() => fireEvent.click(getByLabelText('View Dell Laptop'))).not.toThrow();
  });
});
