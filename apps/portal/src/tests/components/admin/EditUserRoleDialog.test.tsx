import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Admin User' },
    roles: [{ role: 'owner' }],
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    put: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/lib/constants/roles', () => ({
  USER_ROLES: [
    { value: 'platform_admin', label: 'Platform Administrator' },
    { value: 'owner', label: 'School Owner' },
    { value: 'admin', label: 'Admin' },
    { value: 'teacher', label: 'Teacher' },
    { value: 'student', label: 'Student' },
  ],
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-desc">{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, disabled, ...props }: any) => (
    <button disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, disabled, inputProps }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      disabled={disabled}
      onChange={() => onCheckedChange?.()}
      readOnly={!onCheckedChange}
      data-testid={`checkbox-${id}`}
      {...inputProps}
    />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => <div data-testid="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { EditUserRoleDialog } from '@/components/admin/EditUserRoleDialog';
import { backendApi } from '@/lib/backend-api';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const sampleUser = {
  id: 'user1',
  full_name: 'Jane Teacher',
  email: 'jane@school.com',
  phone: '+254712345678',
  user_roles: [{ role: 'teacher' }],
};

describe('EditUserRoleDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when user is null', () => {
    const { container } = wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={null} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders nothing when closed', () => {
    const { container } = wrap(
      <EditUserRoleDialog open={false} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('shows Edit User title', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Edit User');
  });

  it('shows dialog description', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByTestId('dialog-desc')).toHaveTextContent('Update user information and role assignments');
  });

  it('pre-populates full name field', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByDisplayValue('Jane Teacher')).toBeInTheDocument();
  });

  it('pre-populates email field', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByDisplayValue('jane@school.com')).toBeInTheDocument();
  });

  it('pre-populates phone field', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByDisplayValue('+254712345678')).toBeInTheDocument();
  });

  it('renders role checkboxes', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByTestId('checkbox-role-admin')).toBeInTheDocument();
    expect(screen.getByTestId('checkbox-role-teacher')).toBeInTheDocument();
    expect(screen.getByTestId('checkbox-role-student')).toBeInTheDocument();
    expect(screen.getByTestId('checkbox-role-owner')).toBeInTheDocument();
  });

  it('checks teacher role checkbox when user has teacher role', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByTestId('checkbox-role-teacher')).toBeChecked();
  });

  it('does not check admin role checkbox', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByTestId('checkbox-role-admin')).not.toBeChecked();
  });

  it('shows Cancel button', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows Save Changes button', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByText('Save Changes')).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={onOpenChange} user={sampleUser} />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows role labels', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByText('Admin')).toBeInTheDocument();
    expect(screen.getByText('Teacher')).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
  });

  it('shows Assigned Roles section', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByText('Assigned Roles')).toBeInTheDocument();
  });

  it('shows Full Name label', () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );
    expect(screen.getByText(/Full Name/)).toBeInTheDocument();
  });

  it('renders without alert initially (no validation errors)', () => {
    wrap(
      <EditUserRoleDialog
        open={true}
        onOpenChange={vi.fn()}
        user={sampleUser}
      />
    );
    // Alert is only shown when there are validation errors; initially none
    expect(screen.queryByTestId('alert')).toBeNull();
  });

  it('canonicalizes owner and legacy school_admin identifiers in the controls', () => {
    wrap(
      <EditUserRoleDialog
        open={true}
        onOpenChange={vi.fn()}
        user={{ ...sampleUser, user_roles: [{ role: 'owner' }, { role: 'school_admin' }] }}
      />
    );

    expect(screen.getByTestId('checkbox-role-owner')).toBeChecked();
    expect(screen.getByTestId('checkbox-role-admin')).toBeChecked();
    expect(screen.queryByTestId('checkbox-role-school_owner')).toBeNull();
  });

  it('preserves an existing higher role as checked but protected', () => {
    wrap(
      <EditUserRoleDialog
        open={true}
        onOpenChange={vi.fn()}
        user={{ ...sampleUser, user_roles: [{ role: 'platform_admin' }] }}
      />
    );

    const checkbox = screen.getByTestId('checkbox-role-platform_admin');
    expect(checkbox).toBeChecked();
    expect(checkbox).toBeDisabled();
    expect(screen.getByText('Platform Administrator (protected)')).toBeInTheDocument();
  });

  it('submits profile and roles through one atomic endpoint', async () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    expect(backendApi.put).toHaveBeenCalledWith('/user-roles/user1/account', {
      full_name: 'Jane Teacher',
      email: 'jane@school.com',
      phone: '+254712345678',
      roles: ['teacher'],
      shown_roles: ['teacher'],
    }, { ownOutcomeNotice: true });
  });

  it('keeps sending the roles first shown after a box is changed', async () => {
    wrap(
      <EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />
    );

    fireEvent.click(screen.getByTestId('checkbox-role-student'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    expect(backendApi.put).toHaveBeenCalledWith(
      '/user-roles/user1/account',
      expect.objectContaining({ roles: ['teacher', 'student'], shown_roles: ['teacher'] }),
      { ownOutcomeNotice: true },
    );
  });
});

describe('EditUserRoleDialog after an unconfirmed save', () => {
  beforeEach(() => vi.clearAllMocks());

  it('locks Save until reopened, because what the screen showed may no longer be stored', async () => {
    vi.mocked(backendApi.put).mockRejectedValueOnce(new Error('Network Error'));
    wrap(<EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText(/could not confirm whether the roles/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  });
});

describe('BPA-UX-ACCESSIBILITY D3 BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('autofill cannot select role, consent, payer link or destructive confirmation', () => {
    wrap(<EditUserRoleDialog open={true} onOpenChange={vi.fn()} user={sampleUser} />);
    const roleBoxes = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
    expect(roleBoxes.length).toBeGreaterThan(0);
    for (const box of roleBoxes) {
      expect(box.getAttribute('autocomplete')).toBe('off');
    }
  });
});
