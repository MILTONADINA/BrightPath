import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: mockGet, post: mockPost },
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title: string }) => <div>{title}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import HODAuditTool from '@/pages/principal/HODAuditTool';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HODAuditTool', () => {
  beforeEach(() => {
    qc.clear();
    vi.clearAllMocks();
  });

  it('paginates the audit to completion before presenting orphan results', async () => {
    mockGet.mockImplementation((path: string, config?: { params?: { cursor?: string } }) => {
      if (path === '/departments') return Promise.resolve({ data: [] });
      if (config?.params?.cursor) {
        return Promise.resolve({
          data: {
            items: [{
              user_id: '00000000-0000-4000-8000-000000000232',
              full_name: 'Later Orphan W012',
              email: 'later-W012@example.test',
            }],
            total: 2,
            hasMore: false,
            nextCursor: null,
          },
        });
      }
      return Promise.resolve({
        data: {
          items: [{
            user_id: '00000000-0000-4000-8000-000000000231',
            full_name: 'First Orphan W012',
            email: 'first-W012@example.test',
          }],
          total: 2,
          hasMore: true,
          nextCursor: '00000000-0000-4000-8000-000000000231',
        },
      });
    });

    wrap(<HODAuditTool />);

    expect(await screen.findByText('First Orphan W012')).toBeInTheDocument();
    expect(screen.getByText('Later Orphan W012')).toBeInTheDocument();
    expect(screen.getByText(/Found 2 HOD/)).toBeInTheDocument();
    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith(
        '/principal/orphaned-hods',
        expect.objectContaining({
          params: expect.objectContaining({
            cursor: '00000000-0000-4000-8000-000000000231',
          }),
        }),
      );
    });
  });

  it('shows an error rather than a fabricated all-clear on audit failure', async () => {
    mockGet.mockImplementation((path: string) =>
      path === '/departments'
        ? Promise.resolve({ data: [] })
        : Promise.reject(new Error('audit unavailable W012')),
    );

    wrap(<HODAuditTool />);

    expect(await screen.findByText('HOD audit unavailable')).toBeInTheDocument();
    expect(
      screen.queryByText(/All HODs have been properly assigned/),
    ).not.toBeInTheDocument();
  });

  it('shows an error instead of presenting a silently capped oversized audit', async () => {
    mockGet.mockImplementation((path: string) =>
      Promise.resolve({
        data: path === '/departments'
          ? []
          : {
              items: Array.from({ length: 10_001 }, (_, index) => ({
                user_id: `hod-${index}`,
                full_name: `HOD ${index}`,
                email: `hod-${index}@example.test`,
              })),
              total: 10_001,
              hasMore: false,
              nextCursor: null,
            },
      }),
    );

    wrap(<HODAuditTool />);

    expect(await screen.findByText('HOD audit unavailable')).toBeInTheDocument();
    expect(
      screen.queryByText(/All HODs have been properly assigned/),
    ).not.toBeInTheDocument();
  });

  it('preserves a genuine complete all-clear result', async () => {
    mockGet.mockImplementation((path: string) =>
      Promise.resolve({
        data:
          path === '/departments'
            ? []
            : { items: [], total: 0, hasMore: false, nextCursor: null },
      }),
    );

    wrap(<HODAuditTool />);

    expect(
      await screen.findByText(/All HODs have been properly assigned/),
    ).toBeInTheDocument();
  });
});
