import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useUserSessions', () => ({
  useUserSessions: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, ...props }: any) => <div data-testid="alertdialog" {...props}>{children}</div>,
  AlertDialogAction: ({ children, ...props }: any) => <div data-testid="alertdialogaction" {...props}>{children}</div>,
  AlertDialogCancel: ({ children, ...props }: any) => <div data-testid="alertdialogcancel" {...props}>{children}</div>,
  AlertDialogContent: ({ children, ...props }: any) => <div data-testid="alertdialogcontent" {...props}>{children}</div>,
  AlertDialogDescription: ({ children, ...props }: any) => <div data-testid="alertdialogdescription" {...props}>{children}</div>,
  AlertDialogFooter: ({ children, ...props }: any) => <div data-testid="alertdialogfooter" {...props}>{children}</div>,
  AlertDialogHeader: ({ children, ...props }: any) => <div data-testid="alertdialogheader" {...props}>{children}</div>,
  AlertDialogTitle: ({ children, ...props }: any) => <div data-testid="alertdialogtitle" {...props}>{children}</div>,
  AlertDialogTrigger: ({ children, ...props }: any) => <div data-testid="alertdialogtrigger" {...props}>{children}</div>
}));

import { ActiveSessionsList } from '@/components/security/ActiveSessionsList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ActiveSessionsList', () => {
  it('renders ActiveSessionsList without crashing', () => {
    const { container } = wrap(<ActiveSessionsList />);
    expect(container).toBeTruthy();
  });
});
