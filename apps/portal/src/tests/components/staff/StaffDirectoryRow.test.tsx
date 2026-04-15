import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel }: React.ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label'?: string }) => (
    <button onClick={onClick} aria-label={ariaLabel}>{children}</button>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  TableCell: ({ children, sx }: { children: React.ReactNode; sx?: object }) => <td>{children}</td>,
  TableRow: ({ children }: { children: React.ReactNode }) => <tr data-testid="staff-row">{children}</tr>,
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children }: { children: React.ReactNode }) => <div data-testid="avatar">{children}</div>,
  AvatarFallback: ({ children }: { children: React.ReactNode }) => <span data-testid="avatar-fallback">{children}</span>,
}));

vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span>DeleteIcon</span> }));
vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span>EditIcon</span> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>MailIcon</span> }));
vi.mock('@mui/icons-material/Phone', () => ({ default: () => <span>PhoneIcon</span> }));

import { StaffDirectoryRow } from '@/components/staff/StaffDirectoryRow';
import type { StaffMember } from '@/types/common';

const baseMember: StaffMember = {
  id: 'staff-1',
  profile_id: 'p1',
  employee_id: 'emp-001',
  school_id: 'sch-1',
  first_name: 'Alice',
  last_name: 'Johnson',
  email: null,
  phone: null,
  hire_date: '2022-01-15',
  status: 'active',
  created_at: '2022-01-15T00:00:00Z',
  updated_at: '2022-01-15T00:00:00Z',
  designation: 'teacher',
  employee_type: 'teaching',
  employee_number: 'EMP-001',
  profiles: {
    full_name: 'Alice Johnson',
    email: 'alice@school.com',
    phone: '+254711222333',
  },
  departments: [{ department_id: 'd1', department_name: 'Science', staff_id: 'staff-1' }],
  _count: { timetable_entries: 5 },
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <table>
          <tbody>{ui}</tbody>
        </table>
      </MemoryRouter>
    </QueryClientProvider>
  );

describe('StaffDirectoryRow', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders a table row', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByTestId('staff-row')).toBeTruthy();
  });

  it('renders staff member full name', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Alice Johnson')).toBeTruthy();
  });

  it('renders employee number', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/EMP-001/)).toBeTruthy();
  });

  it('renders avatar with correct initials', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByTestId('avatar-fallback').textContent).toBe('AJ');
  });

  it('renders designation badge', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    const badges = screen.getAllByTestId('badge');
    const designationBadge = badges.find((b) => b.getAttribute('data-variant') === 'default');
    expect(designationBadge).toBeTruthy();
  });

  it('renders employee type badge', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('teaching')).toBeTruthy();
  });

  it('renders department name', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Science')).toBeTruthy();
  });

  it('renders email from profiles', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('alice@school.com')).toBeTruthy();
  });

  it('renders phone from profiles', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('+254711222333')).toBeTruthy();
  });

  it('renders timetable entries count badges', () => {
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('5 classes')).toBeTruthy();
    expect(screen.getByText('5 periods')).toBeTruthy();
  });

  it('calls onEdit with member when Edit button clicked', () => {
    const onEdit = vi.fn();
    wrap(<StaffDirectoryRow member={baseMember} onEdit={onEdit} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('Edit staff member'));
    expect(onEdit).toHaveBeenCalledWith(baseMember);
  });

  it('calls onDelete with member id when Delete button clicked', () => {
    const onDelete = vi.fn();
    wrap(<StaffDirectoryRow member={baseMember} onEdit={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('Delete staff member'));
    expect(onDelete).toHaveBeenCalledWith('staff-1');
  });

  it('shows N/A for name when profiles is null', () => {
    wrap(<StaffDirectoryRow member={{ ...baseMember, profiles: null }} onEdit={vi.fn()} onDelete={vi.fn()} />);
    const naElements = screen.getAllByText('N/A');
    expect(naElements.length).toBeGreaterThanOrEqual(1);
  });

  it('shows N/A for department when departments array is empty', () => {
    wrap(<StaffDirectoryRow member={{ ...baseMember, departments: [] }} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('N/A')).toBeTruthy();
  });

  it('shows dash for designation when none provided', () => {
    wrap(<StaffDirectoryRow member={{ ...baseMember, designation: null }} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
  });

  it('shows 0 classes when _count is undefined', () => {
    wrap(<StaffDirectoryRow member={{ ...baseMember, _count: undefined }} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('0 classes')).toBeTruthy();
  });
});
