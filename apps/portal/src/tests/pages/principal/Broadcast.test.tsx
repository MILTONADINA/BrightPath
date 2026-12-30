import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const broadcastFx = vi.hoisted(() => ({
  getRecipientCounts: vi.fn(),
  getRecentAnnouncements: vi.fn(),
  sendAnnouncement: vi.fn(),
}));

vi.mock('@/lib/api/principal-portal', () => ({ principalPortalService: broadcastFx }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div data-testid="broadcast-error"><span>{title}</span><button onClick={retry}>Retry broadcast reads</button></div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => <div data-testid="checkbox" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import Broadcast from '@/pages/principal/Broadcast';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
};

describe('Broadcast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    broadcastFx.getRecipientCounts.mockResolvedValue({ staff: 2, students: 3, parents: 4 });
    broadcastFx.getRecentAnnouncements.mockResolvedValue([]);
    broadcastFx.sendAnnouncement.mockResolvedValue('announcement-1');
  });

  it('loads tenant recipient counts and history, showing each audience count and the empty history', async () => {
    wrap(<Broadcast />);
    expect(await screen.findByText('9 recipients')).toBeInTheDocument();
    expect(broadcastFx.getRecipientCounts).toHaveBeenCalledWith('t1');
    expect(broadcastFx.getRecentAnnouncements).toHaveBeenCalledWith('t1');
    expect(screen.getByText('2 recipients')).toBeInTheDocument();
    expect(screen.getByText('3 recipients')).toBeInTheDocument();
    expect(screen.getByText('4 recipients')).toBeInTheDocument();
    expect(await screen.findByText(/No announcements sent yet/)).toBeInTheDocument();
    expect(screen.queryByTestId('broadcast-error')).toBeNull();
  });

  it.each([
    ['recipient counts', broadcastFx.getRecipientCounts, '0 recipients'],
    ['announcement history', broadcastFx.getRecentAnnouncements, 'No announcements sent yet'],
  ])('INV-TRUTH-001: renders a %s rejection before legitimate-looking data', async (_label, failingRead, hiddenText) => {
    failingRead.mockRejectedValueOnce(new Error('broadcast read unavailable'));
    wrap(<Broadcast />);

    expect(await screen.findByTestId('broadcast-error')).toHaveTextContent('Failed to load broadcast data');
    expect(screen.queryByText(hiddenText, { exact: false })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry broadcast reads'));
    await waitFor(() => {
      expect(broadcastFx.getRecipientCounts).toHaveBeenCalledTimes(2);
      expect(broadcastFx.getRecentAnnouncements).toHaveBeenCalledTimes(2);
    });
  });
});
