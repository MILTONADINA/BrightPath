/**
 * Tests for UsersRoles page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { tenant_id: 't1', school_id: 's1' },
    roles: ['admin'],
  }),
}));

let mockUsers: any[] | undefined = undefined;
let mockIsLoading = false;
vi.mock('@/hooks/useAdmin', () => ({
  useTenantUsers: () => ({
    data: mockUsers,
    isLoading: mockIsLoading,
  }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => (
    <div data-testid="page-header">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  ),
}));

vi.mock('@/components/admin/SendInvitationDialog', () => ({
  SendInvitationDialog: () => <div data-testid="send-invitation-dialog" />,
}));

vi.mock('@/components/admin/EditUserRoleDialog', () => ({
  EditUserRoleDialog: () => <div data-testid="edit-user-role-dialog" />,
}));

vi.mock('@/components/admin/BulkUserImportDialog', () => ({
  BulkUserImportDialog: () => <div data-testid="bulk-import-dialog" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h3 {...props}>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

import UsersRoles from '@/pages/admin/UsersRoles';

describe('UsersRoles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUsers = undefined;
    mockIsLoading = false;
  });

  it('renders page header', () => {
    render(<UsersRoles />);
    expect(screen.getByText('Users & Roles')).toBeInTheDocument();
    expect(screen.getByText('Invite users and manage role assignments')).toBeInTheDocument();
  });

  it('renders add users section', () => {
    render(<UsersRoles />);
    expect(screen.getByText('Add Users')).toBeInTheDocument();
    expect(screen.getByText(/Invite Single User/)).toBeInTheDocument();
    expect(screen.getByText(/Bulk Import Users/)).toBeInTheDocument();
  });

  it('renders existing users section', () => {
    render(<UsersRoles />);
    expect(screen.getByText('Existing Users')).toBeInTheDocument();
    expect(screen.getByText('Manage user roles and access permissions')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    mockIsLoading = true;
    render(<UsersRoles />);
    expect(screen.getByText('Loading users...')).toBeInTheDocument();
  });

  it('shows no users found when list is empty', () => {
    mockUsers = [];
    render(<UsersRoles />);
    expect(screen.getByText('No users found')).toBeInTheDocument();
  });

  it('renders user rows', () => {
    mockUsers = [
      { id: 'u1', full_name: 'John Doe', email: 'john@test.com', phone: '+254700000000', roles: [{ role: 'admin' }], created_at: '2026-01-01T00:00:00Z' },
      { id: 'u2', full_name: 'Jane Smith', email: 'jane@test.com', phone: null, roles: [{ role: 'teacher' }], created_at: '2026-01-02T00:00:00Z' },
    ];
    render(<UsersRoles />);
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('john@test.com')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('jane@test.com')).toBeInTheDocument();
  });

  it('renders table headers', () => {
    mockUsers = [];
    render(<UsersRoles />);
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('Phone')).toBeInTheDocument();
    expect(screen.getByText('Roles')).toBeInTheDocument();
    expect(screen.getByText('Added')).toBeInTheDocument();
    expect(screen.getByText('Actions')).toBeInTheDocument();
  });

  it('renders search input', () => {
    render(<UsersRoles />);
    expect(screen.getByPlaceholderText('Search users...')).toBeInTheDocument();
  });

  it('renders edit buttons for users', () => {
    mockUsers = [
      { id: 'u1', full_name: 'John Doe', email: 'john@test.com', phone: null, roles: [{ role: 'admin' }], created_at: '2026-01-01T00:00:00Z' },
    ];
    render(<UsersRoles />);
    expect(screen.getByText('Edit')).toBeInTheDocument();
  });

  it('displays role badges', () => {
    mockUsers = [
      { id: 'u1', full_name: 'Test User', email: 'test@test.com', phone: null, roles: [{ role: 'school_admin' }], created_at: '2026-01-01T00:00:00Z' },
    ];
    render(<UsersRoles />);
    expect(screen.getByText('school admin')).toBeInTheDocument();
  });
});
