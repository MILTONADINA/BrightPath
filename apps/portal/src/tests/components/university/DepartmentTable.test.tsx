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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table data-testid="table">{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children, colSpan }: any) => <td colSpan={colSpan}>{children}</td>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, 'aria-label': ariaLabel }: any) => (
    <button onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-variant={variant}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => (
    <div data-testid="dialog" data-open={String(open)}>{children}</div>
  ),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));

import { DepartmentTable, DeleteConfirmDialog } from '@/components/university/DepartmentTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockDepartments: any[] = [
  {
    id: 'd1',
    name: 'Computer Science',
    code: 'CS',
    faculty: { name: 'Faculty of Engineering' },
    chair: { first_name: 'Jane', last_name: 'Doe' },
  },
  {
    id: 'd2',
    name: 'Mathematics',
    code: 'MATH',
    faculty: null,
    chair: null,
  },
];

describe('DepartmentTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <DepartmentTable departments={[]} onEdit={vi.fn()} onDeleteClick={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders table headers', () => {
    wrap(<DepartmentTable departments={[]} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Code')).toBeTruthy();
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Faculty')).toBeTruthy();
    expect(screen.getByText('Chair')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });

  it('shows empty state when no departments', () => {
    wrap(<DepartmentTable departments={[]} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText(/No departments found/)).toBeTruthy();
  });

  it('renders department rows', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Computer Science')).toBeTruthy();
    expect(screen.getByText('Mathematics')).toBeTruthy();
  });

  it('renders department codes', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('CS')).toBeTruthy();
    expect(screen.getByText('MATH')).toBeTruthy();
  });

  it('renders faculty name', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Faculty of Engineering')).toBeTruthy();
  });

  it('renders "-" when faculty is null', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('renders chair name', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Jane Doe')).toBeTruthy();
  });

  it('renders "Unassigned" when no chair', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Unassigned')).toBeTruthy();
  });

  it('calls onEdit when edit button clicked', () => {
    const onEdit = vi.fn();
    wrap(<DepartmentTable departments={mockDepartments} onEdit={onEdit} onDeleteClick={vi.fn()} />);
    const editBtn = screen.getByLabelText('Edit Computer Science');
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledWith(mockDepartments[0]);
  });

  it('calls onDeleteClick when delete button clicked', () => {
    const onDeleteClick = vi.fn();
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={onDeleteClick} />);
    const deleteBtn = screen.getByLabelText('Delete Computer Science');
    fireEvent.click(deleteBtn);
    expect(onDeleteClick).toHaveBeenCalledWith('d1');
  });

  it('removes every mutation control in read-only mode while preserving rows', () => {
    wrap(
      <DepartmentTable
        departments={mockDepartments}
        onEdit={vi.fn()}
        onDeleteClick={vi.fn()}
        readOnly
      />
    );

    expect(screen.getAllByText(/Computer Science|Mathematics/).length).toBeGreaterThan(0);
    expect(screen.queryByText('Actions')).toBeNull();
    expect(screen.queryByLabelText('Edit Computer Science')).toBeNull();
    expect(screen.queryByLabelText('Delete Computer Science')).toBeNull();
  });

  it('preserves edit and delete controls in writable mode', () => {
    wrap(<DepartmentTable departments={mockDepartments} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);

    expect(screen.getByLabelText('Edit Computer Science')).toBeInTheDocument();
    expect(screen.getByLabelText('Delete Computer Science')).toBeInTheDocument();
  });
});

describe('DeleteConfirmDialog', () => {
  it('renders without crashing when closed', () => {
    const { container } = wrap(
      <DeleteConfirmDialog
        open={false}
        onOpenChange={vi.fn()}
        departmentName="CS Dept"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows department name when open', () => {
    wrap(
      <DeleteConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        departmentName="Computer Science"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Computer Science')).toBeTruthy();
  });

  it('shows "Confirm Deletion" title', () => {
    wrap(
      <DeleteConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        departmentName="CS"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Confirm Deletion')).toBeTruthy();
  });

  it('shows "Delete Department" button when not pending', () => {
    wrap(
      <DeleteConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        departmentName="CS"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Delete Department')).toBeTruthy();
  });

  it('shows "Deleting..." when isPending=true', () => {
    wrap(
      <DeleteConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        departmentName="CS"
        isPending={true}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Deleting...')).toBeTruthy();
  });

  it('calls onConfirm when delete button clicked', () => {
    const onConfirm = vi.fn();
    wrap(
      <DeleteConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        departmentName="CS"
        isPending={false}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByText('Delete Department'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <DeleteConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        departmentName="CS"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
