import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { CurrencyInput } from '@/components/ui/currency-input';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CurrencyInput', () => {
  it('formats a large exact string without converting it to a number', () => {
    wrap(<CurrencyInput value="9007199254740991.25" onChange={vi.fn()} />);
    expect(screen.getByTestId('input')).toHaveValue('9,007,199,254,740,991.25');
  });

  it('returns an exact decimal string while the operator edits', () => {
    const onChange = vi.fn();
    wrap(<CurrencyInput value="12.00" onChange={onChange} />);
    fireEvent.change(screen.getByTestId('input'), { target: { value: '1234.56' } });
    expect(onChange).toHaveBeenCalledWith('1234.56');
    expect(typeof onChange.mock.calls[0][0]).toBe('string');
  });
});
