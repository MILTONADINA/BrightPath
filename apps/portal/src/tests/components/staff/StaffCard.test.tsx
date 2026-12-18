import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode; sx?: object }) => <div data-testid="staff-card">{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, 'aria-label': ariaLabel }: React.ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label'?: string }) => (
    <button onClick={onClick} disabled={disabled} aria-label={ariaLabel}>{children}</button>
  ),
}));

vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span>EditIcon</span> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>MailIcon</span> }));
vi.mock('@mui/icons-material/Phone', () => ({ default: () => <span>PhoneIcon</span> }));
vi.mock('@mui/icons-material/Security', () => ({ default: () => <span>SecurityIcon</span> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <span>VisibilityIcon</span> }));

import { StaffCard } from '@/components/staff/StaffCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const baseMember = {
  id: 'staff-1',
  user_id: 'user-1',
  full_name: 'Jane Smith',
  username: 'jane.smith',
  email: 'jane@school.com',
  phone: '+254712345678',
  roles: ['teacher', 'hod'],
};

describe('StaffCard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('links the email with mailto: and the phone with tel:', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('jane@school.com').closest('a')).toHaveAttribute('href', 'mailto:jane@school.com');
    expect(screen.getByText('+254712345678').closest('a')).toHaveAttribute('href', 'tel:+254712345678');
  });

  it('renders the staff member full name', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('Jane Smith')).toBeTruthy();
  });

  it('renders username with @ prefix', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('@jane.smith')).toBeTruthy();
  });

  it('renders email link', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('jane@school.com')).toBeTruthy();
  });

  it('renders phone link', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('+254712345678')).toBeTruthy();
  });

  it('renders role badges', () => {
    wrap(<StaffCard member={baseMember} />);
    const badges = screen.getAllByTestId('badge');
    const roleTexts = badges.map((b) => b.textContent);
    expect(roleTexts.some((t) => t?.includes('teacher'))).toBe(true);
    expect(roleTexts.some((t) => t?.includes('hod'))).toBe(true);
  });

  it('does not show Pending badge when isPending=false', () => {
    wrap(<StaffCard member={{ ...baseMember, isPending: false }} />);
    expect(screen.queryByText('Pending')).toBeNull();
  });

  it('shows Pending badge when isPending=true', () => {
    wrap(<StaffCard member={{ ...baseMember, isPending: true }} />);
    expect(screen.getByText('Pending')).toBeTruthy();
  });

  it('renders Manage Roles button when onManageRoles provided and not pending', () => {
    wrap(<StaffCard member={baseMember} onManageRoles={vi.fn()} />);
    expect(screen.getByText('Roles')).toBeTruthy();
  });

  it('does not render Manage Roles button when isPending=true', () => {
    wrap(<StaffCard member={{ ...baseMember, isPending: true }} onManageRoles={vi.fn()} />);
    expect(screen.queryByText('Roles')).toBeNull();
  });

  it('calls onManageRoles with the linked auth user id when Roles is clicked', () => {
    const onManageRoles = vi.fn();
    wrap(<StaffCard member={baseMember} onManageRoles={onManageRoles} />);
    fireEvent.click(screen.getByText('Roles'));
    expect(onManageRoles).toHaveBeenCalledWith('user-1');
  });

  it('preserves the organization namespace when managing roles', () => {
    const onManageRoles = vi.fn();
    wrap(
      <StaffCard
        member={{ ...baseMember, organization_id: 'organization-1' }}
        onManageRoles={onManageRoles}
      />,
    );
    fireEvent.click(screen.getByText('Roles'));
    expect(onManageRoles).toHaveBeenCalledWith('user-1', 'organization-1');
  });

  it('renders View button', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('View')).toBeTruthy();
  });

  it('navigates to staff profile on View click', () => {
    wrap(<StaffCard member={baseMember} />);
    fireEvent.click(screen.getByText('View'));
    expect(mockNavigate).toHaveBeenCalledWith('/staff/staff-1');
  });

  it('renders Edit button', () => {
    wrap(<StaffCard member={baseMember} />);
    expect(screen.getByText('Edit')).toBeTruthy();
  });

  it('navigates to edit page on Edit click', () => {
    wrap(<StaffCard member={baseMember} />);
    fireEvent.click(screen.getByText('Edit'));
    expect(mockNavigate).toHaveBeenCalledWith('/staff/staff-1/edit');
  });

  it('never renders a legacy temporary password supplied by stale data', () => {
    const legacyMember = {
      ...baseMember,
      isPending: true,
      temp_password: 'TempPass@123',
    };
    wrap(<StaffCard member={legacyMember} />);
    expect(screen.queryByText('TempPass@123')).toBeNull();
  });

  it('omits the mailto link but keeps name and phone when email is null', () => {
    const { container } = wrap(<StaffCard member={{ ...baseMember, email: null }} />);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('+254712345678')).toBeInTheDocument();
  });

  it('omits the tel link but keeps name and email when phone is null', () => {
    const { container } = wrap(<StaffCard member={{ ...baseMember, phone: null }} />);
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('jane@school.com')).toBeInTheDocument();
  });
});
