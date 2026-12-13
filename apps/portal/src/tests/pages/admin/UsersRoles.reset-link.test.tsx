// INV-SEC-220: the staff view offers "Create reset link" for other people only, and only to staff who may.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const auth = vi.hoisted(() => ({ canCreateStaff: true }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'me', tenant_id: 't1', full_name: 'Me Admin' },
    hasRole: () => auth.canCreateStaff,
    isLoading: false,
    getCurrentTenantId: () => 't1',
  }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/useAdmin', () => ({
  useTenantUsers: () => ({
    data: [
      { id: 'me', full_name: 'Me Admin', email: 'me@s.example', roles: [{ role: 'school_admin' }] },
      { id: 'u2', full_name: 'Ada Teacher', email: 'ada@s.example', roles: [{ role: 'teacher' }] },
    ],
    isLoading: false,
  }),
}));
vi.mock('@/components/staff/AddStaffDialog', () => ({ AddStaffDialog: () => null }));
vi.mock('@/components/admin/EditUserRoleDialog', () => ({ EditUserRoleDialog: () => null }));
vi.mock('@/components/identity/RecoveryLinkDialog', () => ({
  RecoveryLinkDialog: ({ open, target }: { open: boolean; target: { id: string; name: string } | null }) =>
    open && target ? <div data-testid="reset-dialog">{target.id}:{target.name}</div> : null,
}));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: () => null }));
vi.mock('@/components/ui/card', () => {
  const box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return { Card: box, CardContent: box, CardHeader: box, CardTitle: box, CardDescription: box };
});
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ComponentProps<'button'>) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (props: React.ComponentProps<'input'>) => <input {...props} /> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: { children?: React.ReactNode }) => <span>{children}</span> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: { children?: React.ReactNode }) => <table>{children}</table>,
  TableBody: ({ children }: { children?: React.ReactNode }) => <tbody>{children}</tbody>,
  TableCell: ({ children }: { children?: React.ReactNode }) => <td>{children}</td>,
  TableHead: ({ children }: { children?: React.ReactNode }) => <th>{children}</th>,
  TableHeader: ({ children }: { children?: React.ReactNode }) => <thead>{children}</thead>,
  TableRow: ({ children }: { children?: React.ReactNode }) => <tr>{children}</tr>,
}));

import UsersRoles from '@/pages/admin/UsersRoles';

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <UsersRoles />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  auth.canCreateStaff = true;
});

describe('UsersRoles reset link', () => {
  it('offers the action for another person, never for the signed-in administrator', () => {
    show();
    const rows = screen.getAllByRole('row');
    const own = rows.find((r) => within(r).queryByText('Me Admin'));
    const other = rows.find((r) => within(r).queryByText('Ada Teacher'));
    expect(own && within(own).queryByRole('button', { name: 'Create reset link' })).toBeNull();
    expect(other && within(other).getByRole('button', { name: 'Create reset link' })).toBeInTheDocument();
  });

  it('opens the dialog for that person', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Create reset link' }));
    expect(screen.getByTestId('reset-dialog')).toHaveTextContent('u2:Ada Teacher');
  });

  it('does not offer the action to staff who cannot create staff', () => {
    auth.canCreateStaff = false;
    show();
    expect(screen.queryByRole('button', { name: 'Create reset link' })).not.toBeInTheDocument();
  });
});
