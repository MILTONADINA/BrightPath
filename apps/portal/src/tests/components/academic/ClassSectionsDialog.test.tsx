import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useClasses', () => ({ useClasses: () => ({ data: [], isLoading: false }) }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { ClassSectionsDialog } from '@/components/academic/ClassSectionsDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  name: '',
  capacity: 30,
  academic_year_id: '',
  grade_level_id: '',
  room_number: '',
  class_teacher_id: '',
};

describe('ClassSectionsDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <ClassSectionsDialog
        open={false}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders Add Class title when no editingClass', () => {
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[{ id: 'gl1', name: 'Grade 1' }]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Add Class');
  });

  it('renders Edit Class title when editingClass is set', () => {
    const editingClass = { id: 'c1', name: 'Class A', capacity: 30, academic_year_id: '', grade_level_id: '', room_number: '', class_teacher_id: '', tenant_id: 't1', created_at: '', updated_at: '' } as any;
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={editingClass}
        formData={{ ...defaultFormData, name: 'Class A' }}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Edit Class');
  });

  it('shows Create button when not editing', () => {
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText('Create')).toBeInTheDocument();
  });

  it('shows Update button when editing', () => {
    const editingClass = { id: 'c1', name: 'Class A' } as any;
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={editingClass}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText('Update')).toBeInTheDocument();
  });

  it('disables submit button while creating', () => {
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[]}
        isCreating={true}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    const submitBtn = screen.getByText('Create').closest('button');
    expect(submitBtn).toBeDisabled();
  });

  it('renders grade level options', () => {
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[{ id: 'gl1', name: 'Grade 1' }, { id: 'gl2', name: 'Grade 2' }]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText('Grade 1')).toBeInTheDocument();
    expect(screen.getByText('Grade 2')).toBeInTheDocument();
  });

  it('renders staff options with full name', () => {
    const staff = [
      { id: 's1', users: { profiles: { full_name: 'Jane Doe' } } },
    ] as any;
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={staff}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('renders academic year options', () => {
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[{ id: 'ay1', name: '2024/2025' }]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText('2024/2025')).toBeInTheDocument();
  });

  it('renders Cancel button', () => {
    wrap(
      <ClassSectionsDialog
        open={true}
        onOpenChange={vi.fn()}
        editingClass={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        gradeLevels={[]}
        staff={[]}
        academicYears={[]}
        isCreating={false}
        isUpdating={false}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });
});
