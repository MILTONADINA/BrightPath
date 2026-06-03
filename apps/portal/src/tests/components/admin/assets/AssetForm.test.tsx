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
