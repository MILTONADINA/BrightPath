import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const refetch = vi.fn();
let failedRead = '';
vi.mock('@/hooks/useHODCommunications', () => ({
  useHODDepartmentInfo: () => ({ data: { id: 'd1', name: 'Science' }, isLoading: false, error: failedRead === 'department' ? new Error('department offline') : null, refetch }),
  useDepartmentStaffCount: () => ({ data: 7, isLoading: false, error: failedRead === 'staff' ? new Error('staff offline') : null, refetch }),
  useHODAnnouncements: () => ({ data: [{ id: 'a1', title: 'Update', content: 'x', target_audience: 'staff', created_at: '2026-01-01' }], isLoading: false, error: failedRead === 'announcements' ? new Error('announcements offline') : null, refetch }),
  useCreateHODAnnouncement: () => ({ mutate: vi.fn(), isPending: false }),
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

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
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

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

vi.mock('@/pages/hod/ComposeAnnouncementDialog', () => ({
  ComposeAnnouncementDialog: (props: any) => <div data-testid="ComposeAnnouncementDialog">{props.children || 'ComposeAnnouncementDialog'}</div>
}));

import DepartmentCommunications from '@/pages/hod/DepartmentCommunications';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DepartmentCommunications', () => {
  beforeEach(() => { failedRead = ''; });
  it('renders without crashing', () => {
    const { container } = wrap(<DepartmentCommunications />);
    expect(container).toBeTruthy();
  });

  it('labels the backend-capped announcement window without inventing a term scope', () => {
    wrap(<DepartmentCommunications />);
    expect(screen.getByText('Announcements loaded (20 maximum)')).toBeInTheDocument();
    expect(screen.getByText('Your most recent department announcements')).toBeInTheDocument();
    expect(screen.queryByText('This term')).toBeNull();
  });

  it.each(['department', 'staff', 'announcements'])('surfaces a %s outage before false communication facts', (read) => {
    failedRead = read;
    wrap(<DepartmentCommunications />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent(`${read} offline`);
    expect(screen.queryByText('Announcements loaded (20 maximum)')).not.toBeInTheDocument();
  });
});
