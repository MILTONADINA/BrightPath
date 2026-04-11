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
  DialogDescription: ({ children }: any) => <div data-testid="dialog-desc">{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, id, ...props }: any) => <input type="checkbox" id={id} checked={checked} readOnly {...props} />,
}));

import { TermFormDialog } from '@/components/academic/TermFormDialog';
import type { TermFormData } from '@/types/database';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData: TermFormData = {
  academic_year_id: '',
  name: '',
  number: 1,
  start_date: '2024-01-01',
  end_date: '2024-03-31',
  is_current: false,
};

describe('TermFormDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <TermFormDialog
        open={false}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('shows Add Term title when not editing', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Add Term');
  });

  it('shows Edit Term title when editing', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={true}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Edit Term');
  });

  it('shows Create button when not editing', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByText('Create')).toBeInTheDocument();
  });

  it('shows Update button when editing', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={true}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByText('Update')).toBeInTheDocument();
  });

  it('disables submit when isPending', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={true}
      />
    );
    expect(screen.getByText('Create').closest('button')).toBeDisabled();
  });

  it('renders academic year options', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[{ id: 'ay1', name: '2024/2025' }, { id: 'ay2', name: '2025/2026' }]}
        isPending={false}
      />
    );
    expect(screen.getByText('2024/2025')).toBeInTheDocument();
    expect(screen.getByText('2025/2026')).toBeInTheDocument();
  });

  it('renders term name field', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={{ ...defaultFormData, name: 'Term 1' }}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByText('Term Name *')).toBeInTheDocument();
  });

  it('renders is_current checkbox', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={{ ...defaultFormData, is_current: true }}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByText('Mark as current term')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={false}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows edit description when editing', () => {
    wrap(
      <TermFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingTerm={true}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        academicYears={[]}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog-desc')).toHaveTextContent('Update the term details');
  });
});
