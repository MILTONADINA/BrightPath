import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...p }: any) => <button onClick={onClick} disabled={disabled} data-variant={variant} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, placeholder, type, ...p }: any) => <input onChange={onChange} value={value ?? ''} placeholder={placeholder} type={type} {...p} />,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, htmlFor, ...p }: any) => <label htmlFor={htmlFor} {...p}>{children}</label> }));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => <div data-value={value} onClick={() => onValueChange?.('user1')}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/lib/api/owner', () => ({}));

import { AssignPrincipalDialog } from '@/pages/owner/AssignPrincipalDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockSchool = { id: 's1', name: 'Sunrise Academy', principal_id: null, principal_name: undefined, principal_email: undefined } as any;
const mockSchoolWithPrincipal = { id: 's2', name: 'Valley High', principal_id: 'p1', principal_name: 'Dr. Jane', principal_email: 'jane@school.edu' } as any;

const availableUsers = [
  { id: 'u1', full_name: 'Alice Mwangi', email: 'alice@school.edu' },
  { id: 'u2', full_name: 'Bob Kamau', email: 'bob@school.edu' },
];

describe('AssignPrincipalDialog', () => {
  it('renders dialog when isOpen=true', () => {
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchool}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('Assign Principal')).toBeTruthy();
  });

  it('does not render when isOpen=false', () => {
    wrap(
      <AssignPrincipalDialog
        isOpen={false}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchool}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('shows Change Principal title when school has a principal', () => {
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchoolWithPrincipal}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    expect(screen.getByText('Change Principal')).toBeTruthy();
  });

  it('renders form inputs for inviting a new principal', () => {
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchool}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    expect(screen.getByPlaceholderText('John Doe')).toBeTruthy();
    expect(screen.getByPlaceholderText('principal@school.edu')).toBeTruthy();
  });

  it('shows Send Invitation button disabled when email/name empty', () => {
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchool}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    const btn = screen.getByText('Send Invitation').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('calls onInvitePrincipal when Send Invitation is clicked with data', () => {
    const onInvite = vi.fn();
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchool}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail="test@school.edu"
        setInviteEmail={vi.fn()}
        inviteName="Test Name"
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={onInvite}
        assignPending={false}
        invitePending={false}
      />
    );
    fireEvent.click(screen.getByText('Send Invitation'));
    expect(onInvite).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={onOpenChange}
        selectedSchool={mockSchool}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows current principal info when school has one', () => {
    wrap(
      <AssignPrincipalDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        selectedSchool={mockSchoolWithPrincipal}
        availableUsers={availableUsers}
        selectedUserId=""
        setSelectedUserId={vi.fn()}
        inviteEmail=""
        setInviteEmail={vi.fn()}
        inviteName=""
        setInviteName={vi.fn()}
        onAssignPrincipal={vi.fn()}
        onInvitePrincipal={vi.fn()}
        assignPending={false}
        invitePending={false}
      />
    );
    expect(screen.getByText('Dr. Jane')).toBeTruthy();
    expect(screen.getByText('jane@school.edu')).toBeTruthy();
  });
});
