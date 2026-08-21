import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const useCommunicationTemplatesMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: useCommunicationTemplatesMock,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: { title: string; message: string; retry?: () => void }) => (
    <div data-testid="errorstate">
      <span>{title}</span><span>{message}</span>
      {retry ? <button onClick={retry}>Retry template load</button> : null}
    </div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import CommunicationTemplatesManager from '@/pages/messaging/CommunicationTemplatesManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationTemplatesManager', () => {
  beforeEach(() => {
    useCommunicationTemplatesMock.mockReturnValue({
      templates: [], pendingApprovals: [], isLoading: false, error: null, refetch: vi.fn(),
    });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<CommunicationTemplatesManager />);
    expect(container).toBeTruthy();
  });

  it('renders a retryable error instead of the empty-template state', () => {
    const refetch = vi.fn();
    useCommunicationTemplatesMock.mockReturnValue({
      templates: [], pendingApprovals: [], isLoading: false,
      error: new Error('template service unavailable'), refetch,
    });

    wrap(<CommunicationTemplatesManager />);

    expect(screen.getByTestId('errorstate')).toHaveTextContent('Failed to load');
    expect(screen.queryByText('No templates')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry template load' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('preserves the truthful empty state after a successful empty response', () => {
    wrap(<CommunicationTemplatesManager />);

    expect(screen.getByText('No templates')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(4);
  });
});
