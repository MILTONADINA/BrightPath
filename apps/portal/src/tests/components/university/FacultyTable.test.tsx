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

import { FacultyTable, FacultyDeleteDialog } from '@/components/university/FacultyTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockFaculties: any[] = [
  {
    id: 'f1',
    name: 'Faculty of Engineering',
    code: 'FOE',
    dean: { first_name: 'Alice', last_name: 'Johnson' },
    departments: [],
  },
  {
    id: 'f2',
    name: 'Faculty of Science',
    code: 'FOS',
    dean: null,
    departments: [],
  },
];

describe('FacultyTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <FacultyTable faculties={[]} onEdit={vi.fn()} onDeleteClick={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders table headers', () => {
    wrap(<FacultyTable faculties={[]} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Code')).toBeTruthy();
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Dean')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });

  it('shows empty state when no faculties', () => {
    wrap(<FacultyTable faculties={[]} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText(/No faculties found/)).toBeTruthy();
  });

  it('renders faculty rows', () => {
    wrap(<FacultyTable faculties={mockFaculties} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Faculty of Engineering')).toBeTruthy();
    expect(screen.getByText('Faculty of Science')).toBeTruthy();
  });

  it('renders faculty codes', () => {
    wrap(<FacultyTable faculties={mockFaculties} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('FOE')).toBeTruthy();
    expect(screen.getByText('FOS')).toBeTruthy();
  });

  it('renders dean name', () => {
    wrap(<FacultyTable faculties={mockFaculties} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Alice Johnson')).toBeTruthy();
  });

  it('renders "Unassigned" when no dean', () => {
    wrap(<FacultyTable faculties={mockFaculties} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    expect(screen.getByText('Unassigned')).toBeTruthy();
  });

  it('calls onEdit when edit button clicked', () => {
    const onEdit = vi.fn();
    wrap(<FacultyTable faculties={mockFaculties} onEdit={onEdit} onDeleteClick={vi.fn()} />);
    const editBtn = screen.getByLabelText('Edit Faculty of Engineering');
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledWith(mockFaculties[0]);
  });

  it('calls onDeleteClick when delete button clicked', () => {
    const onDeleteClick = vi.fn();
    wrap(<FacultyTable faculties={mockFaculties} onEdit={vi.fn()} onDeleteClick={onDeleteClick} />);
    const deleteBtn = screen.getByLabelText('Delete Faculty of Engineering');
    fireEvent.click(deleteBtn);
    expect(onDeleteClick).toHaveBeenCalledWith('f1');
  });

  it('renders edit and delete buttons for each faculty', () => {
    wrap(<FacultyTable faculties={mockFaculties} onEdit={vi.fn()} onDeleteClick={vi.fn()} />);
    const editBtns = screen.getAllByLabelText(/^Edit /);
    const deleteBtns = screen.getAllByLabelText(/^Delete /);
    expect(editBtns).toHaveLength(2);
    expect(deleteBtns).toHaveLength(2);
  });
});

describe('FacultyDeleteDialog', () => {
  it('renders without crashing when closed', () => {
    const { container } = wrap(
      <FacultyDeleteDialog
        open={false}
        onOpenChange={vi.fn()}
        facultyName="Engineering"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows faculty name when open', () => {
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName="Faculty of Engineering"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Faculty of Engineering')).toBeTruthy();
  });

  it('shows "Confirm Deletion" title', () => {
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName="FOE"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Confirm Deletion')).toBeTruthy();
  });

  it('shows warning about deleting departments', () => {
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName="FOE"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText(/associated departments/)).toBeTruthy();
  });

  it('shows "Delete Faculty" when not pending', () => {
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName="FOE"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Delete Faculty')).toBeTruthy();
  });

  it('shows "Deleting..." when isPending=true', () => {
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName="FOE"
        isPending={true}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('Deleting...')).toBeTruthy();
  });

  it('calls onConfirm when delete button clicked', () => {
    const onConfirm = vi.fn();
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName="FOE"
        isPending={false}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByText('Delete Faculty'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={onOpenChange}
        facultyName="FOE"
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('uses "this faculty" fallback when facultyName is empty', () => {
    wrap(
      <FacultyDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        facultyName=""
        isPending={false}
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByText('this faculty')).toBeTruthy();
  });
});
