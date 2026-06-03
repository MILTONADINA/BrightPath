import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useAdmin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useAdmin')>();
  return {
    ...actual,
    useTenantUsers: () => ({ data: [], isLoading: false }),
  };
});

vi.mock('@/components/admin/SendInvitationDialog', () => ({
  SendInvitationDialog: ({ open }: any) => open ? <div data-testid="send-invitation-dialog" /> : null,
}));
vi.mock('@/components/admin/EditUserRoleDialog', () => ({
  EditUserRoleDialog: ({ open }: any) => open ? <div data-testid="edit-user-role-dialog" /> : null,
}));
vi.mock('@/components/admin/BulkUserImportDialog', () => ({
  BulkUserImportDialog: ({ open }: any) => open ? <div data-testid="bulk-user-import-dialog" /> : null,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="page-header"><h1>{title}</h1><p>{description}</p></div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <span {...props}>{children}</span> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

import UsersRoles from '@/pages/admin/UsersRoles';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsersRoles', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<UsersRoles />);
    expect(container).toBeTruthy();
  });

  it('shows Users & Roles page header', () => {
    const { getByText } = wrap(<UsersRoles />);
    expect(getByText('Users & Roles')).toBeTruthy();
  });

  it('shows Invite Single User button', () => {
    const { getByText } = wrap(<UsersRoles />);
    expect(getByText('Invite Single User')).toBeTruthy();
  });

  it('shows Bulk Import Users button', () => {
    const { getByText } = wrap(<UsersRoles />);
    expect(getByText('Bulk Import Users')).toBeTruthy();
  });

  it('shows No users found when empty', () => {
    const { getByText } = wrap(<UsersRoles />);
    expect(getByText('No users found')).toBeTruthy();
  });
});
