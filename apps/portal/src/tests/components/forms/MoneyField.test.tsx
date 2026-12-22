import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

import { MoneyField } from '@/components/forms/MoneyField';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MoneyField', () => {
  it('labels the amount input, shows the KSh symbol, accepts at most 2 decimals and normalizes on blur', () => {
    const onValueChange = vi.fn();
    wrap(<MoneyField id="fee" label="Fee amount" onValueChange={onValueChange} />);
    const input = screen.getByLabelText('Fee amount');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    expect(screen.getByText('KSh')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '12.345' } });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('');

    fireEvent.change(input, { target: { value: '12.5' } });
    expect(onValueChange).toHaveBeenLastCalledWith({ amount: '12.5', currency: 'KES' });

    fireEvent.blur(input);
    expect(onValueChange).toHaveBeenLastCalledWith({ amount: '12.50', currency: 'KES' });
    expect(input).toHaveValue('12.50');
  });
});
