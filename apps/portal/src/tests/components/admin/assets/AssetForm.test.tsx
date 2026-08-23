import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAssets', () => ({
  useCreateAsset: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateAsset: () => ({ mutate: vi.fn(), isPending: false }),
  useAssetCategories: () => ({ data: [{ id: 'cat1', category_name: 'Electronics' }] }),
}));

vi.mock('@/types/database.types', () => ({}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, id, type, ...props }: any) => (
    <input id={id} value={value} onChange={onChange} type={type || 'text'} {...props} />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, ...props }: any) => (
    <textarea value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render: renderFn, control, name }: any) =>
    renderFn({ field: { value: '', onChange: vi.fn(), onBlur: vi.fn(), name, ref: vi.fn() } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormMessage: () => null,
}));

import { AssetForm } from '@/components/admin/assets/AssetForm';
import { assetSchema } from '@/components/admin/assets/assetSchema';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssetForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders Asset Name label', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Asset Name *')).toBeTruthy();
  });

  it('renders Asset Code label', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Asset Code *')).toBeTruthy();
  });

  it('renders Category label', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Category *')).toBeTruthy();
  });

  it('renders Create Asset submit button', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Create Asset')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('renders Condition label', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Condition *')).toBeTruthy();
  });

  it('renders Status label', () => {
    const { getByText } = wrap(<AssetForm onSuccess={vi.fn()} />);
    expect(getByText('Status *')).toBeTruthy();
  });
});

describe('assetSchema empty-optional normalization', () => {
  const base = {
    asset_name: 'Dell Laptop',
    asset_code: 'LAP-001',
    asset_category_id: 'cat1',
    condition: 'good' as const,
    status: 'in_storage' as const,
  };

  it('strips an emptied purchase_date to undefined (avoids @IsDateString 400)', () => {
    const parsed = assetSchema.parse({ ...base, purchase_date: '' });
    expect(parsed.purchase_date).toBeUndefined();
  });

  it('keeps a valid purchase_date string', () => {
    const parsed = assetSchema.parse({ ...base, purchase_date: '2026-01-15' });
    expect(parsed.purchase_date).toBe('2026-01-15');
  });

  it('strips an emptied purchase_price to undefined (does not coerce "" to 0)', () => {
    const parsed = assetSchema.parse({ ...base, purchase_price: '' });
    expect(parsed.purchase_price).toBeUndefined();
  });

  // INV-MONEY-002: CreateAssetDto/UpdateAssetDto guard purchase_price with
  // @IsExactMoney, which rejects a JSON number outright. The schema must hand
  // POST/PATCH /assets an exact decimal STRING, never a float.
  it('keeps a typed purchase_price as an exact decimal string (never a number)', () => {
    const parsed = assetSchema.parse({ ...base, purchase_price: '1500.50' });
    expect(parsed.purchase_price).toBe('1500.50');
    expect(typeof parsed.purchase_price).toBe('string');
  });

  it('normalises typed price text without routing it through a float', () => {
    expect(assetSchema.parse({ ...base, purchase_price: '007.50' }).purchase_price).toBe('7.50');
    expect(assetSchema.parse({ ...base, purchase_price: '1500' }).purchase_price).toBe('1500.00');
    expect(assetSchema.parse({ ...base, purchase_price: '.5' }).purchase_price).toBe('0.50');
  });

  it('converts a numeric purchase_price to the exact wire string', () => {
    const parsed = assetSchema.parse({ ...base, purchase_price: 1500.5 });
    expect(parsed.purchase_price).toBe('1500.50');
  });

  it('rejects a price that cannot be stored exactly at 2dp instead of rounding it', () => {
    expect(() => assetSchema.parse({ ...base, purchase_price: '10.005' })).toThrow();
    expect(() => assetSchema.parse({ ...base, purchase_price: 0.1 + 0.2 })).toThrow();
    expect(() => assetSchema.parse({ ...base, purchase_price: '-5' })).toThrow();
    expect(() => assetSchema.parse({ ...base, purchase_price: 'abc' })).toThrow();
  });
});
