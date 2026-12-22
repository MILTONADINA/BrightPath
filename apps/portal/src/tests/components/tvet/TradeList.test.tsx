import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/tvet/TradeFormDialog', () => ({
  TradeFormDialog: (props: any) => <div data-testid="TradeFormDialog">{props.children || 'TradeFormDialog'}</div>,
  DeleteTradeDialog: (props: any) => <div data-testid="DeleteTradeDialog">{props.children || 'DeleteTradeDialog'}</div>
}));

const tvetApi = vi.hoisted(() => ({
  fetchTrades: vi.fn(() => Promise.resolve([{ id: 'tr1', name: 'Electrical Installation', code: 'EI01' }])),
}));
vi.mock('@/lib/api/tvet', () => ({
  fetchTrades: tvetApi.fetchTrades,
  createTrade: vi.fn(),
  updateTrade: vi.fn(),
  deleteTrade: vi.fn(),
}));

vi.mock('@/components/tvet/TradeTable', () => ({
  TradeTable: ({ trades }: { trades: Array<{ name: string }> }) => <div data-testid="TradeTable">{trades.map((t) => t.name).join(',')}</div>
}));

import { TradeList } from '@/components/tvet/TradeList';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TradeList', () => {
  it('shows the loading message, then fetches trades and hands them to the trade table', async () => {
    wrap(<TradeList />);
    expect(screen.getByText('Loading trades...')).toBeInTheDocument();
    expect(await screen.findByTestId('TradeTable')).toHaveTextContent('Electrical Installation');
    expect(tvetApi.fetchTrades).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Trade Departments')).toBeInTheDocument();
  });
});
