import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const bulkEnrollMutation = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('@/hooks/useBulkOperations', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  return {
    useBulkEnrollStudents: () => {
      const [data, setData] = ReactActual.useState<any>();
      return {
        mutateAsync: async (...args: unknown[]) => {
          const result = await bulkEnrollMutation.mutateAsync(...args);
          setData(result);
          return result;
        },
        data,
        reset: bulkEnrollMutation.reset,
        isPending: false,
      };
    },
  };
});

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({
    data: [
      { id: 'cs-1', name: 'Form 1A', grade_level_id: 'gl-1' },
      { id: 'cs-2', name: 'Form 2B', grade_level_id: 'gl-2' },
    ],
  }),
  useAcademicYears: () => ({
    data: [
      { id: 'ay-1', name: '2025', is_current: true },
      { id: 'ay-2', name: '2024', is_current: false },
    ],
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, disabled, ...props }: any) => (
    <button
      data-testid="button"
      onClick={onClick}
      data-variant={variant}
      data-size={size}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  const SelectContext = ReactActual.createContext<((value: string) => void) | undefined>(undefined);
  return {
    Select: ({ children, value, onValueChange }: any) => (
      <SelectContext.Provider value={onValueChange}>
        <div data-testid="select" data-value={value}>{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
    SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
    SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
    SelectItem: ({ children, value }: any) => {
      const onValueChange = ReactActual.useContext(SelectContext);
      return <button type="button" data-value={value} onClick={() => onValueChange?.(value)}>{children}</button>;
    },
  };
});

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, ...props }: any) => (
    <input
      data-testid="checkbox"
      type="checkbox"
      checked={checked}
      onChange={() => onCheckedChange?.()}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@mui/icons-material/People', () => ({
  default: (props: any) => <svg data-testid="people-icon" {...props} />,
}));

import { BulkEnrollDialog } from '@/components/students/BulkEnrollDialog';
import type { StudentWithFullProfile } from '@/types/database';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockStudents: StudentWithFullProfile[] = [
  {
    id: 'stu-1',
    admission_number: 'ADM001',
    current_status: 'active',
    profile: { full_name: 'Alice Mwangi' },
  } as any,
  {
    id: 'stu-2',
    admission_number: 'ADM002',
    current_status: 'inactive',
    profile: { full_name: 'Bob Otieno' },
  } as any,
];

describe('BulkEnrollDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bulkEnrollMutation.mutateAsync.mockResolvedValue({
      success: 0,
      failed: 0,
      outcomes: [],
    });
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(
      <BulkEnrollDialog open={false} onOpenChange={vi.fn()} students={mockStudents} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders Bulk Enroll Students title', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Bulk Enroll Students')).toBeTruthy();
  });

  it('renders Academic Year label', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Academic Year')).toBeTruthy();
  });

  it('renders Class Section label', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Class Section')).toBeTruthy();
  });

  it('renders academic year options', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('2025 (Current)')).toBeTruthy();
    expect(screen.getByText('2024')).toBeTruthy();
  });

  it('renders class section options', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Form 1A')).toBeTruthy();
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('renders student names in the list', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.getByText('Bob Otieno')).toBeTruthy();
  });

  it('renders student admission numbers', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('ADM001')).toBeTruthy();
    expect(screen.getByText('ADM002')).toBeTruthy();
  });

  it('renders student status badges', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('active')).toBeTruthy();
    expect(screen.getByText('inactive')).toBeTruthy();
  });

  it('renders checkboxes for each student', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    const checkboxes = screen.getAllByTestId('checkbox');
    expect(checkboxes.length).toBe(2);
  });

  it('renders Select Students counter with 0 selected initially', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Select Students (0 selected)')).toBeTruthy();
  });

  it('renders Select All button', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Select All')).toBeTruthy();
  });

  it('toggles to Deselect All after clicking Select All', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    const selectAllBtn = screen.getByText('Select All');
    fireEvent.click(selectAllBtn);
    expect(screen.getByText('Deselect All')).toBeTruthy();
  });

  it('updates selected count after clicking Select All', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    fireEvent.click(screen.getByText('Select All'));
    expect(screen.getByText('Select Students (2 selected)')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Enroll 0 Students button when none selected', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByText('Enroll 0 Students')).toBeTruthy();
  });

  it('enroll button is disabled when no students selected', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    const enrollBtn = screen.getAllByTestId('button').find(b => b.textContent?.includes('Enroll 0'));
    expect(enrollBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<BulkEnrollDialog open={true} onOpenChange={onOpenChange} students={mockStudents} />);
    const cancelBtn = screen.getAllByTestId('button').find(b => b.textContent === 'Cancel');
    fireEvent.click(cancelBtn!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders people icon in title', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByTestId('people-icon')).toBeTruthy();
  });

  it('renders scroll area for student list', () => {
    wrap(<BulkEnrollDialog open={true} onOpenChange={vi.fn()} students={mockStudents} />);
    expect(screen.getByTestId('scroll-area')).toBeTruthy();
  });

  it('keeps the failed student selected and the dialog open after partial enrollment', async () => {
    bulkEnrollMutation.mutateAsync.mockResolvedValueOnce({
      success: 1,
      failed: 1,
      outcomes: [
        { requestedId: 'stu-1', status: 'succeeded' },
        { requestedId: 'stu-2', status: 'failed', reason: 'Capacity reached' },
      ],
    });
    const onOpenChange = vi.fn();
    const { container } = wrap(
      <BulkEnrollDialog open={true} onOpenChange={onOpenChange} students={mockStudents} />,
    );

    fireEvent.click(screen.getByText('Select All'));
    fireEvent.click(container.querySelector('[data-value="ay-1"]')!);
    fireEvent.click(container.querySelector('[data-value="cs-1"]')!);
    fireEvent.click(screen.getByText('Enroll 2 Students'));

    await waitFor(() => expect(screen.getByText('Partial completion')).toBeTruthy());
    expect(screen.getByText(/Bob Otieno: Capacity reached/)).toBeTruthy();
    expect(screen.getByText('Select Students (1 selected)')).toBeTruthy();
    const checkboxes = screen.getAllByTestId('checkbox') as HTMLInputElement[];
    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
