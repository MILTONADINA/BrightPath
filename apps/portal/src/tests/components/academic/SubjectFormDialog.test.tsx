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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { SubjectFormDialog } from '@/components/academic/SubjectFormDialog';
import { type SubjectFormData } from '@/components/academic/SubjectFormDialog.types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData: SubjectFormData = {
  subject_code: '',
  name: '',
  description: '',
  category: 'core',
};

describe('SubjectFormDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <SubjectFormDialog
        open={false}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('shows Add Subject title when not editing', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Add Subject');
  });

  it('shows Edit Subject title when editing', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={true}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Edit Subject');
  });

  it('shows Create button when not editing', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Create')).toBeInTheDocument();
  });

  it('shows Update button when editing', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={true}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Update')).toBeInTheDocument();
  });

  it('disables submit when isPending', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(screen.getByText('Create').closest('button')).toBeDisabled();
  });

  it('shows category options', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Core Subject')).toBeInTheDocument();
    expect(screen.getByText('Elective')).toBeInTheDocument();
    expect(screen.getByText('Co-curricular')).toBeInTheDocument();
  });

  it('renders form fields', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={{ subject_code: 'MAT', name: 'Mathematics', description: 'Math desc', category: 'core' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Subject Code *')).toBeInTheDocument();
    expect(screen.getByText('Subject Name *')).toBeInTheDocument();
  });

  it('shows add description when not editing', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-description')).toHaveTextContent('Create a new subject');
  });

  it('shows edit description when editing', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={true}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-description')).toHaveTextContent('Update the subject details');
  });

  it('shows Cancel button', () => {
    wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });
});
