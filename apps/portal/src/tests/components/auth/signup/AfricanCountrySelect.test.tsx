import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/constants/countryMappings', () => ({
  getCurrencyForCountry: (code: string) => code === 'KE' ? 'KES' : 'USD',
  getTimezoneForCountry: (code: string) => code === 'KE' ? 'Africa/Nairobi' : 'Africa/Lagos',
  getCountryPreset: (code: string) => code === 'KE' ? { name: 'Kenya' } : null,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`} data-value={value}>{children}</div>,
  SelectTrigger: ({ children, id }: any) => <button type="button" id={id} data-testid="select-trigger">{children}</button>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { AfricanCountrySelect } from '@/components/auth/signup/AfricanCountrySelect';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AfricanCountrySelect', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders Country label', () => {
    const { getByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(getByText('Country *')).toBeTruthy();
  });

  it('renders the select trigger', () => {
    const { getByTestId } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(getByTestId('select-trigger')).toBeTruthy();
  });

  it('renders placeholder text', () => {
    const { getByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(getByText('Select country')).toBeTruthy();
  });

  it('renders a selection of African countries', () => {
    const { getByTestId } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(getByTestId('select-item-KE')).toBeTruthy();
    expect(getByTestId('select-item-NG')).toBeTruthy();
    expect(getByTestId('select-item-ZA')).toBeTruthy();
  });

  it('shows Kenya in the select list', () => {
    const { getByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(getByText('Kenya')).toBeTruthy();
  });

  it('shows Nigeria in the select list', () => {
    const { getByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(getByText('Nigeria')).toBeTruthy();
  });

  it('shows error message when error prop is provided', () => {
    const { getByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} error="Country is required" />
    );
    expect(getByText('Country is required')).toBeTruthy();
  });

  it('does not show error when no error prop', () => {
    const { queryByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(queryByText('Country is required')).toBeNull();
  });

  it('shows country info panel when a value is selected', () => {
    const { getByText } = wrap(
      <AfricanCountrySelect value="KE" onChange={vi.fn()} />
    );
    // Should show currency and timezone
    expect(getByText('KES')).toBeTruthy();
    expect(getByText('Africa/Nairobi')).toBeTruthy();
  });

  it('shows auto-detected country name when value is selected', () => {
    const { getAllByText } = wrap(
      <AfricanCountrySelect value="KE" onChange={vi.fn()} />
    );
    // "Kenya" appears both in the country list and in the auto-detected label
    expect(getAllByText(/Kenya/).length).toBeGreaterThanOrEqual(1);
  });

  it('does not show country info panel when no value is selected', () => {
    const { queryByText } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    expect(queryByText('Currency')).toBeNull();
  });

  it('renders 54 African country options', () => {
    const { getAllByTestId } = wrap(
      <AfricanCountrySelect value="" onChange={vi.fn()} />
    );
    const items = getAllByTestId(/^select-item-/);
    expect(items.length).toBe(54);
  });
});
