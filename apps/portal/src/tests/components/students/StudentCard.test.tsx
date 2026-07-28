import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, size, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
      data-testid="checkbox"
      {...props}
    />
  ),
}));

import {
  StudentCard,
  type StudentCardStudent,
} from '@/components/students/StudentCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockStudent: StudentCardStudent = {
  id: 'student1',
  first_name: 'John',
  last_name: 'Doe',
  admission_number: 'ADM001',
  email: 'john@school.com',
  phone: '+254700000001',
  status: 'active',
  student_enrollments: [
    {
      class_sections: {
        id: 'section1',
        classes: { id: 'class1', name: 'Form 1A' },
      },
    },
  ],
};

describe('StudentCard', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders student name', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('John Doe')).toBeTruthy();
  });

  it('renders admission number', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('ADM001')).toBeTruthy();
  });

  it('renders class from the nested class_sections relation', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.queryByText('Form 1A')).not.toBeNull();
  });

  it('shows Not assigned when no enrollments', () => {
    const student = { ...mockStudent, student_enrollments: [] };
    wrap(<StudentCard student={student} />);
    expect(screen.getByText('Not assigned')).toBeTruthy();
  });

  it('renders email link', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('john@school.com')).toBeTruthy();
  });

  it('renders phone link', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('+254700000001')).toBeTruthy();
  });

  it('does not render email when no email', () => {
    const student = { ...mockStudent, email: null };
    wrap(<StudentCard student={student} />);
    expect(screen.queryByText('john@school.com')).toBeNull();
  });

  it('does not render phone when no phone', () => {
    const student = { ...mockStudent, phone: null };
    wrap(<StudentCard student={student} />);
    expect(screen.queryByText('+254700000001')).toBeNull();
  });

  it('renders active status badge', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('renders inactive status badge', () => {
    const student = { ...mockStudent, status: 'inactive' };
    wrap(<StudentCard student={student} />);
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('renders suspended status badge with destructive variant', () => {
    const student = { ...mockStudent, status: 'suspended' };
    wrap(<StudentCard student={student} />);
    const badge = screen.getByText('Suspended').closest('[data-testid="badge"]');
    expect(badge?.getAttribute('data-variant')).toBe('destructive');
  });

  it('renders View button', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('View')).toBeTruthy();
  });

  it('renders Edit button', () => {
    wrap(<StudentCard student={mockStudent} />);
    expect(screen.getByText('Edit')).toBeTruthy();
  });

  it('navigates to the canonical student detail route on View click', () => {
    wrap(<StudentCard student={mockStudent} />);
    fireEvent.click(screen.getByText('View'));
    // The real route is /students/:id/details (see shared.routes.tsx).
    expect(mockNavigate).toHaveBeenCalledWith('/students/student1/details');
  });

  it('navigates to the student detail route on Edit click', () => {
    wrap(<StudentCard student={mockStudent} />);
    fireEvent.click(screen.getByText('Edit'));
    // Editing now happens on the wired detail page; both actions resolve to the
    // canonical /students/:id/details route (no separate /edit route exists).
    expect(mockNavigate).toHaveBeenCalledWith('/students/student1/details');
  });

  it('renders delete button when onDelete provided', () => {
    const onDelete = vi.fn();
    wrap(<StudentCard student={mockStudent} onDelete={onDelete} />);
    const buttons = screen.getAllByRole('button');
    // 3 buttons: View, Edit, Delete
    expect(buttons.length).toBe(3);
  });

  it('calls onDelete with student id', () => {
    const onDelete = vi.fn();
    wrap(<StudentCard student={mockStudent} onDelete={onDelete} />);
    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[buttons.length - 1]);
    expect(onDelete).toHaveBeenCalledWith('student1');
  });

  it('renders checkbox when onSelect provided', () => {
    const onSelect = vi.fn();
    wrap(<StudentCard student={mockStudent} onSelect={onSelect} isSelected={false} />);
    expect(screen.getByTestId('checkbox')).toBeTruthy();
  });

  it('calls onSelect when checkbox changed', () => {
    const onSelect = vi.fn();
    wrap(<StudentCard student={mockStudent} onSelect={onSelect} isSelected={false} />);
    fireEvent.click(screen.getByTestId('checkbox'));
    expect(onSelect).toHaveBeenCalledWith('student1', true);
  });
});
