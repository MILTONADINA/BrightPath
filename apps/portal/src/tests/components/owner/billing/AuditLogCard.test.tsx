import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table data-testid="table">{children}</table>,
  TableHeader: ({ children }: any) => <thead data-testid="table-header">{children}</thead>,
  TableBody: ({ children }: any) => <tbody data-testid="table-body">{children}</tbody>,
  TableRow: ({ children }: any) => <tr data-testid="table-row">{children}</tr>,
  TableHead: ({ children }: any) => <th data-testid="table-head">{children}</th>,
  TableCell: ({ children, colSpan, ...props }: any) => <td data-testid="table-cell" colSpan={colSpan} {...props}>{children}</td>,
}));

import { AuditLogCard } from '@/components/owner/billing/AuditLogCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const sampleLogs = [
  {
    id: 'log-1',
    created_at: '2026-01-15T10:00:00Z',
    event_type: 'created',
    entity_type: 'invoice',
    entity_id: 'inv-1',
    description: 'Invoice created for January billing',
    user_id: 'u1',
  },
  {
    id: 'log-2',
    created_at: '2026-01-16T14:30:00Z',
    event_type: 'payment_received',
    entity_type: 'payment',
    entity_id: 'pay-1',
    description: 'Payment received via M-Pesa',
    user_id: 'u2',
  },
  {
    id: 'log-3',
    created_at: '2026-01-17T09:00:00Z',
    event_type: 'deleted',
    entity_type: 'invoice',
    entity_id: 'inv-2',
    description: 'Invoice cancelled and deleted',
  },
];

describe('AuditLogCard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<AuditLogCard logs={sampleLogs} />);
    expect(container).toBeTruthy();
  });

  it('shows Audit Log title', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Audit Log')).toBeTruthy();
  });

  it('shows Track all billing-related activities description', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Track all billing-related activities')).toBeTruthy();
  });

  it('renders table', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByTestId('table')).toBeTruthy();
  });

  it('shows Timestamp column header', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Timestamp')).toBeTruthy();
  });

  it('shows Event column header', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Event')).toBeTruthy();
  });

  it('shows Entity column header', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Entity')).toBeTruthy();
  });

  it('shows Description column header', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('renders log entries in table body', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Invoice created for January billing')).toBeTruthy();
  });

  it('shows event type badges', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    const matches = screen.getAllByText('created');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('shows entity type badges', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    const invoiceBadges = screen.getAllByText('invoice');
    expect(invoiceBadges.length).toBeGreaterThan(0);
  });

  it('shows filter selects', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    const selects = screen.getAllByTestId('select');
    expect(selects.length).toBe(2);
  });

  it('shows Clear Filters button', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText('Clear Filters')).toBeTruthy();
  });

  it('shows count of entries', () => {
    wrap(<AuditLogCard logs={sampleLogs} />);
    expect(screen.getByText(`Showing ${sampleLogs.length} of ${sampleLogs.length} entries`)).toBeTruthy();
  });

  it('shows No audit logs found when logs are empty', () => {
    wrap(<AuditLogCard logs={[]} />);
    expect(screen.getByText('No audit logs found')).toBeTruthy();
  });

  it('shows 0 of 0 entries for empty logs', () => {
    wrap(<AuditLogCard logs={[]} />);
    expect(screen.getByText('Showing 0 of 0 entries')).toBeTruthy();
  });
});
