/**
 * Tests for InviteStepEmployment component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) =>
    React.createElement('input', { ...props, 'data-testid': `input-${props.id || props.placeholder}` }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value }: { children: React.ReactNode; value?: string }) =>
    React.createElement('div', { 'data-testid': 'select', 'data-value': value }, children),
  SelectContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('option', { value }, children),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectValue: ({ placeholder }: { placeholder?: string }) => React.createElement('span', {}, placeholder),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant }: { children: React.ReactNode; onClick?: () => void; variant?: string }) =>
    React.createElement('button', { onClick, 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => React.createElement('div', { 'data-testid': 'calendar' }),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  PopoverContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '15/04/2026',
}));

vi.mock('@/lib/constants/roles', () => ({
  USER_ROLES: [
    { value: 'teacher', label: 'Teacher' },
    { value: 'admin', label: 'Admin' },
    { value: 'student', label: 'Student' },
    { value: 'parent', label: 'Parent' },
  ],
  STAFF_ROLE_OPTIONS: [
    { value: 'teacher', label: 'Teacher' },
    { value: 'admin', label: 'Admin' },
  ],
}));

import { InviteStepEmployment } from '@/components/onboarding/steps/InviteStepEmployment';

const createMockRegister = () => (name: string) => ({
  name,
  ref: vi.fn(),
  onChange: vi.fn(),
  onBlur: vi.fn(),
});

const mockDepartments = [
  { id: 'dept-1', name: 'Mathematics' },
  { id: 'dept-2', name: 'Science' },
];
// Mirrors the real STAFF_ROLE_OPTIONS entries (labels come from USER_ROLES).
const mockRoleOptions = [
  { value: "teacher", label: "Subject Teacher", description: "Teaching staff" },
  { value: "admin", label: "Administrator / Secretary", description: "School administrative officer" },
] as const;

describe('InviteStepEmployment', () => {
  let queryClient: QueryClient;
  const mockWatch = vi.fn().mockReturnValue(undefined);
  const mockSetValue = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props = {}) =>
    render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(InviteStepEmployment, {
              register: createMockRegister() as any,
              errors: {},
              watch: mockWatch as any,
              setValue: mockSetValue as any,
              departments: mockDepartments,
              roleOptions: mockRoleOptions,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Employee Number label', () => {
    renderComponent();
    expect(screen.getByText('Employee Number')).toBeTruthy();
  });

  it('renders Hire Date label', () => {
    renderComponent();
    expect(screen.getByText('Hire Date *')).toBeTruthy();
  });

  it('renders Role label', () => {
    renderComponent();
    expect(screen.getByText('Role')).toBeTruthy();
  });

  it('renders Department label', () => {
    renderComponent();
    expect(screen.getByText('Department')).toBeTruthy();
  });

  it('explains secure email account setup', () => {
    renderComponent();
    expect(screen.getByText(/secure link where the user creates their password/i)).toBeTruthy();
  });

  it('renders employee number input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('EMP001')).toBeTruthy();
  });

  it('renders pick a date button initially', () => {
    renderComponent();
    expect(screen.getByText('Pick a date')).toBeTruthy();
  });

  it('shows formatted hire date when selected', () => {
    mockWatch.mockImplementation((field: string) => {
      if (field === 'hire_date') return new Date('2026-04-15');
      return undefined;
    });
    renderComponent();
    expect(screen.getByText('15/04/2026')).toBeTruthy();
  });

  it('shows role error when provided', () => {
    const errors = { role: { message: 'Role is required', type: 'required' } };
    renderComponent({ errors });
    expect(screen.getByText('Role is required')).toBeTruthy();
  });

  it('shows hire-date validation errors', () => {
    const errors = { hire_date: { message: 'Hire date is required', type: 'required' } };
    renderComponent({ errors });
    expect(screen.getByText('Hire date is required')).toBeTruthy();
  });

  it('filters out student and parent roles', () => {
    renderComponent();
    expect(screen.queryByText('Student')).toBeNull();
    expect(screen.queryByText('Parent')).toBeNull();
  });

  it('renders Teacher and Admin role options', () => {
    renderComponent();
    expect(screen.getByText('Subject Teacher')).toBeTruthy();
    expect(screen.getByText('Administrator / Secretary')).toBeTruthy();
  });

  it('renders department options', () => {
    renderComponent();
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('Science')).toBeTruthy();
  });

  it('renders the persisted job-title field', () => {
    renderComponent();
    expect(screen.getByText('Job Title (Optional)')).toBeTruthy();
    expect(screen.getByPlaceholderText('Senior Mathematics Teacher')).toBeTruthy();
  });

  it('renders with empty departments list', () => {
    renderComponent({ departments: [] });
    expect(screen.getByText('Role')).toBeTruthy();
  });
});
