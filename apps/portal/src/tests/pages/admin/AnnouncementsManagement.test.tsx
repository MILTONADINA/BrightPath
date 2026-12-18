import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const h = vi.hoisted(() => ({
  announcements: [] as Array<Record<string, unknown>>,
  pagination: { total: 0, page: 1, limit: 25, hasMore: false },
  requested: undefined as { page?: number; limit?: number } | undefined,
  isLoading: true,
}));

vi.mock('@/hooks/useAnnouncements', () => ({
  useAnnouncements: (_target: string | undefined, page: { page?: number; limit?: number }) => {
    h.requested = page;
    return { announcements: h.announcements, pagination: h.pagination, isLoading: h.isLoading, error: null, createAnnouncement: vi.fn(), isCreating: false };
  }
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

import AnnouncementsManagement from '@/pages/admin/AnnouncementsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AnnouncementsManagement', () => {
  beforeEach(() => {
    h.announcements = [];
    h.pagination = { total: 0, page: 1, limit: 25, hasMore: false };
    h.requested = undefined;
    h.isLoading = true;
  });

  it('requests the first bounded page and shows only a progress indicator while it loads', () => {
    const { getByRole, queryByTestId } = wrap(<AnnouncementsManagement />);
    expect(h.requested).toEqual({ page: 1, limit: 25 });
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
  });

  it('uses persisted publication dates for Active and omits the unsupported Type concept', () => {
    h.isLoading = false;
    h.announcements = [{
      id: 'a1',
      title: 'Term opens',
      content: 'Welcome back',
      priority: 'normal',
      is_published: true,
      publish_at: '2020-01-01T00:00:00.000Z',
      expires_at: '2099-01-01T00:00:00.000Z',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    }];
    h.pagination = { total: 80, page: 1, limit: 25, hasMore: true };

    const { getByText, queryByText } = wrap(<AnnouncementsManagement />);
    const activeCard = getByText('Active on this page (25 maximum)').closest<HTMLElement>('[data-testid="card"]');
    const totalCard = getByText('Total announcements').closest<HTMLElement>('[data-testid="card"]');

    expect(activeCard).not.toBeNull();
    expect(within(activeCard!).getByText('1')).toBeTruthy();
    expect(totalCard).not.toBeNull();
    expect(within(totalCard!).getByText('80')).toBeTruthy();
    expect(getByText('Published on this page (25 maximum)')).toBeTruthy();
    expect(getByText('High priority on this page (25 maximum)')).toBeTruthy();
    expect(getByText('Showing 1 of 80 announcements (page 1)')).toBeTruthy();
    expect(h.requested).toEqual({ page: 1, limit: 25 });
    expect(queryByText('Type')).toBeNull();
    expect(queryByText('Info')).toBeNull();
  });
});
