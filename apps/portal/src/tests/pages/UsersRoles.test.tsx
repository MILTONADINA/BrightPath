/**
 * Tests for UsersRoles page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

let mockRoles = ['admin'];

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { tenant_id: 't1', school_id: 's1' },
    roles: mockRoles.map((role) => ({ role })),
    hasRole: (role: string) => mockRoles.includes(role),
  }),
}));

let mockUsers: any[] | undefined = undefined;
let mockIsLoading = false;
let mockIsError = false;
let mockError: Error | null = null;
const mockRefetch = vi.fn();
let receivedSearch = '';
vi.mock('@/hooks/useAdmin', () => ({
  useTenantUsers: (_tenantId: string, search: string) => {
    receivedSearch = search;
    return {
    data: mockUsers,
    isLoading: mockIsLoading,
    isError: mockIsError,
    error: mockError,
    refetch: mockRefetch,
  }},
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div><span>{title}</span><button onClick={retry}>Retry users</button></div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => (
    <div data-testid="page-header">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  ),
}));

vi.mock('@/components/staff/AddStaffDialog', () => ({
  AddStaffDialog: ({ open }: { open: boolean }) => open
    ? <div data-testid="add-staff-dialog" />
    : null,
}));

vi.mock('@/components/admin/EditUserRoleDialog', () => ({
  EditUserRoleDialog: () => <div data-testid="edit-user-role-dialog" />,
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
    mockIsError = false;
    mockError = null;
    receivedSearch = '';
    mockRoles = ['admin'];
  });

  it('renders page header', () => {
    render(<UsersRoles />);
    expect(screen.getByText('Users & Roles')).toBeInTheDocument();
    expect(screen.getByText('Add staff and manage role assignments')).toBeInTheDocument();
  });

  it('renders canonical add-staff section', () => {
    render(<UsersRoles />);
    expect(screen.getAllByText('Add Staff').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Bulk Import Users/)).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByText('Add Staff').at(-1)!);
    expect(screen.getByTestId('add-staff-dialog')).toBeInTheDocument();
  });

  it('does not offer staff provisioning to roles the endpoint rejects', () => {
    mockRoles = ['org_admin'];

    render(<UsersRoles />);

    expect(screen.queryByText('Add Staff')).not.toBeInTheDocument();
    expect(screen.queryByTestId('add-staff-dialog')).not.toBeInTheDocument();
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

  it('shows a retryable outage instead of a false empty tenant', () => {
    mockIsError = true;
    mockError = new Error('tenant-users-tagged-outage');
    render(<UsersRoles />);

    expect(screen.getByText('Unable to load users')).toBeInTheDocument();
    expect(screen.queryByText('No users found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry users' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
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

  it('sends search text to the server-backed query', () => {
    mockUsers = [];
    render(<UsersRoles />);
    fireEvent.change(screen.getByPlaceholderText('Search users...'), {
      target: { value: 'tagged after row 100' },
    });

    expect(receivedSearch).toBe('tagged after row 100');
    expect(screen.getByText('No users match your search')).toBeInTheDocument();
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
