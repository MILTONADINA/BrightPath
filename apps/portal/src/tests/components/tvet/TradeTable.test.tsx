import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/tvet', () => ({}));

vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span>edit</span> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span>del</span> }));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children, colSpan }: any) => <td colSpan={colSpan}>{children}</td>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel }: any) => (
    <button onClick={onClick} aria-label={ariaLabel}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

import { TradeTable } from '@/components/tvet/TradeTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockTrades = [
  {
    id: 't1',
    code: 'EI',
    name: 'Electrical Installation',
    trade_category: 'Construction',
    is_active: true,
  },
  {
    id: 't2',
    code: 'PL',
    name: 'Plumbing',
    trade_category: null,
    is_active: false,
  },
] as any;

describe('TradeTable', () => {
  it('renders without crashing', () => {
    wrap(<TradeTable trades={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Code')).toBeTruthy();
  });

  it('shows table headers', () => {
    wrap(<TradeTable trades={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Code')).toBeTruthy();
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Category')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });

  it('shows empty state when no trades', () => {
    wrap(<TradeTable trades={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/No trades found/i)).toBeTruthy();
  });

  it('renders trade rows', () => {
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Electrical Installation')).toBeTruthy();
    expect(screen.getByText('Plumbing')).toBeTruthy();
  });

  it('shows trade codes', () => {
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('EI')).toBeTruthy();
    expect(screen.getByText('PL')).toBeTruthy();
  });

  it('shows Active badge for active trade', () => {
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('shows Inactive badge for inactive trade', () => {
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('calls onEdit when edit button clicked', () => {
    const onEdit = vi.fn();
    wrap(<TradeTable trades={mockTrades} onEdit={onEdit} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('Edit Electrical Installation'));
    expect(onEdit).toHaveBeenCalledWith(mockTrades[0]);
  });

  it('calls onDelete when delete button clicked', () => {
    const onDelete = vi.fn();
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('Delete Electrical Installation'));
    expect(onDelete).toHaveBeenCalledWith('t1');
  });

  it('shows dash for null category', () => {
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('shows category when present', () => {
    wrap(<TradeTable trades={mockTrades} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Construction')).toBeTruthy();
  });
});
