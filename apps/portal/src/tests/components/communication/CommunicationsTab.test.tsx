import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/hooks/useCommunication', () => ({
  useSendCommunication: () => ({
    data: null,
    isLoading: true,
    error: null,
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    refetch: vi.fn(),
  }),
  getCommunicationIcon: vi.fn(),
  getCommunicationColor: vi.fn(),
  CommunicationWithDetails: vi.fn(),
}));

const communicationPages = vi.hoisted(() => ({
  current: {
    data: undefined as { pages: { data: unknown[] }[] } | undefined,
    isLoading: true,
    error: null as Error | null,
    refetch: vi.fn(),
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
  },
}));

vi.mock('@/hooks/useCommunicationPages', () => ({
  useCommunicationPages: () => communicationPages.current,
}));

vi.mock('@/lib/api/notifications', () => ({
  deleteCommunication: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => (
    <div data-testid="confirmationdialog" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/communication/CommunicationDialog', () => ({
  CreateCommunicationDialog: (props: any) => (
    <div data-testid="CreateCommunicationDialog">
      {props.children || 'CreateCommunicationDialog'}
    </div>
  ),
}));

import { CommunicationsTab } from '@/components/communication/CommunicationsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CommunicationsTab', () => {
  beforeEach(() => {
    communicationPages.current = {
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    };
  });

  it('shows the loading message and neither an error nor an empty claim while pages load', () => {
    wrap(<CommunicationsTab />);
    expect(screen.getByText('Communications')).toBeInTheDocument();
    expect(screen.getByText('Loading communications...')).toBeInTheDocument();
    expect(screen.queryByText(/No communications found/i)).toBeNull();
    expect(screen.queryByText('Communications unavailable')).toBeNull();
  });

  it('shows the verified-empty message when the first page loads with no communications', () => {
    communicationPages.current = {
      data: { pages: [{ data: [] }] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    };
    wrap(<CommunicationsTab />);
    expect(screen.getByText(/No communications found/i)).toBeInTheDocument();
    expect(screen.queryByText('Loading communications...')).toBeNull();
  });

  it('renders a retryable read error instead of an empty communications claim', () => {
    const refetch = vi.fn();
    communicationPages.current = {
      data: { pages: [{ data: [] }] },
      isLoading: false,
      error: new Error('offline'),
      refetch,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    };

    wrap(<CommunicationsTab />);

    expect(screen.getByText('Communications unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/No communications found/i)).toBeNull();
    fireEvent.click(screen.getByText(/retry/i));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
