import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [{ role: 'teacher' }] }),
    put: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/lib/constants/roles', () => ({
  USER_ROLES: [
    { value: 'teacher', label: 'Subject Teacher' },
    { value: 'admin', label: 'Administrator / Secretary' },
    { value: 'hod', label: 'Head of Department' },
  ],
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dialog-footer">{children}</div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({
    checked,
    id,
    disabled,
    onCheckedChange,
  }: {
    checked?: boolean;
    id?: string;
    disabled?: boolean;
    onCheckedChange?: (checked: boolean) => void;
  }) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      data-testid="checkbox"
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({
    children,
    htmlFor,
  }: {
    children: React.ReactNode;
    htmlFor?: string;
  }) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => (
    <div role="alert">{children}</div>
  ),
  AlertDescription: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));

vi.mock('@mui/icons-material/ErrorOutline', () => ({
  default: () => <span>ErrorIcon</span>,
}));

import { ManageRolesDialog } from '@/components/staff/ManageRolesDialog';
import { backendApi } from '@/lib/backend-api';

const USER_ID = 'user-uuid-1234';
const ORGANIZATION_ID = '11111111-1111-4111-8111-111111111111';

describe('ManageRolesDialog', () => {
  const makeQc = () =>
    new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const wrap = (ui: React.ReactElement, qc?: QueryClient) =>
    render(
      <QueryClientProvider client={qc ?? makeQc()}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    );

  it('renders nothing when open=false', () => {
    const { container } = wrap(
      <ManageRolesDialog
        open={false}
        onOpenChange={vi.fn()}
        userId={USER_ID}
      />,
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows "Manage Staff Roles" title', () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    expect(screen.getByText('Manage Staff Roles')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    expect(screen.getByText(/Assign or remove roles/i)).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Save Changes button', () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    expect(screen.getByText('Save Changes')).toBeTruthy();
  });

  it('Save Changes button is disabled initially (no changes)', () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    const saveBtn = screen.getByText('Save Changes');
    expect(saveBtn).toBeDisabled();
  });

  it('uses the canonical user UUID for role reads, never a staff-row UUID', async () => {
    wrap(
      <ManageRolesDialog open={true} onOpenChange={vi.fn()} userId={USER_ID} />,
    );
    await screen.findByText('Subject Teacher');
    expect(vi.mocked(backendApi.get)).toHaveBeenCalledWith(
      `/user-roles/${USER_ID}`,
    );
    expect(vi.mocked(backendApi.get)).not.toHaveBeenCalledWith(
      '/user-roles/staff-uuid-1234',
    );
  });

  it('binds a complete role replacement to the displayed organization', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: [{ role: 'teacher', organization_id: ORGANIZATION_ID }],
    });
    wrap(
      <ManageRolesDialog
        open={true}
        onOpenChange={vi.fn()}
        userId={USER_ID}
        organizationId={ORGANIZATION_ID}
      />,
    );

    fireEvent.click(await screen.findByLabelText('Administrator / Secretary'));
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(vi.mocked(backendApi.put)).toHaveBeenCalledWith(
        `/user-roles/${USER_ID}`,
        {
          roles: ['teacher', 'admin'],
          expected_roles: ['teacher'],
          organization_id: ORGANIZATION_ID,
        },
      );
    });
  });
});
