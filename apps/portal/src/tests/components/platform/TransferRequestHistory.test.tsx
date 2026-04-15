import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/platform', () => ({
  getPlatformStats: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

import { TransferRequestHistory } from '@/components/platform/TransferRequestHistory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockRequests = [
  {
    id: 'req-1',
    tenant_name: 'Springfield Academy',
    to_principal: { full_name: 'Jane Doe' },
    status: 'approved',
  },
  {
    id: 'req-2',
    tenant_name: 'Greenwood School',
    to_principal: { full_name: 'John Smith' },
    status: 'rejected',
  },
];

describe('TransferRequestHistory', () => {
  it('renders the card', () => {
    wrap(<TransferRequestHistory requests={[]} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Request History title', () => {
    wrap(<TransferRequestHistory requests={[]} />);
    expect(screen.getByText('Request History')).toBeTruthy();
  });

  it('shows description', () => {
    wrap(<TransferRequestHistory requests={[]} />);
    expect(screen.getByText('Previously reviewed transfer requests')).toBeTruthy();
  });

  it('shows empty message when no requests', () => {
    wrap(<TransferRequestHistory requests={[]} />);
    expect(screen.getByText('No request history')).toBeTruthy();
  });

  it('renders tenant names', () => {
    wrap(<TransferRequestHistory requests={mockRequests as any} />);
    expect(screen.getByText('Springfield Academy')).toBeTruthy();
    expect(screen.getByText('Greenwood School')).toBeTruthy();
  });

  it('renders principal full names', () => {
    wrap(<TransferRequestHistory requests={mockRequests as any} />);
    expect(screen.getByText('Jane Doe')).toBeTruthy();
    expect(screen.getByText('John Smith')).toBeTruthy();
  });

  it('renders status badges', () => {
    wrap(<TransferRequestHistory requests={mockRequests as any} />);
    expect(screen.getByText('approved')).toBeTruthy();
    expect(screen.getByText('rejected')).toBeTruthy();
  });

  it('uses default variant for approved status', () => {
    wrap(<TransferRequestHistory requests={[mockRequests[0]] as any} />);
    const badge = screen.getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('default');
  });

  it('uses destructive variant for rejected status', () => {
    wrap(<TransferRequestHistory requests={[mockRequests[1]] as any} />);
    const badge = screen.getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('destructive');
  });

  it('renders correct number of request items', () => {
    wrap(<TransferRequestHistory requests={mockRequests as any} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges).toHaveLength(2);
  });

  it('renders single request correctly', () => {
    wrap(<TransferRequestHistory requests={[mockRequests[0]] as any} />);
    expect(screen.getByText('Springfield Academy')).toBeTruthy();
    expect(screen.queryByText('Greenwood School')).toBeNull();
  });
});
