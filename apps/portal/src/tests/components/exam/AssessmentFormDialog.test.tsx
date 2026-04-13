import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

import { AssessmentFormDialog } from '@/components/exam/AssessmentFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseFormData = {
  name: '',
  type: 'exam',
  max_marks: 100,
  weight: 30,
  due_date: '',
  term_id: ''
};

const mockTerms = [
  { id: 't1', name: 'Term 1', is_current: true },
  { id: 't2', name: 'Term 2' }
];

describe('AssessmentFormDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <AssessmentFormDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={baseFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        isEditing={false}
        terms={mockTerms}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={baseFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        isEditing={false}
        terms={mockTerms}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows "Create Assessment" title when not editing', () => {
    const { getByText } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={baseFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        isEditing={false}
        terms={mockTerms}
      />
    );
    expect(getByText('Create Assessment')).toBeTruthy();
  });

  it('shows "Edit Assessment" title when editing', () => {
    const { getByText } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...baseFormData, name: 'Mid-Term' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        isEditing={true}
        terms={mockTerms}
      />
    );
    expect(getByText('Edit Assessment')).toBeTruthy();
  });

  it('calls onSubmit when Create button is clicked', () => {
    const onSubmit = vi.fn();
    const { getAllByTestId } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...baseFormData, name: 'Test Assessment' }}
        onFormDataChange={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
        isEditing={false}
        terms={mockTerms}
      />
    );
    const buttons = getAllByTestId('button');
    const createBtn = buttons.find(b => b.textContent === 'Create');
    fireEvent.click(createBtn!);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows "Creating..." when isPending and not editing', () => {
    const { getByText } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...baseFormData, name: 'Test' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
        isEditing={false}
        terms={mockTerms}
      />
    );
    expect(getByText('Creating...')).toBeTruthy();
  });

  it('shows "Saving..." when isPending and editing', () => {
    const { getByText } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...baseFormData, name: 'Test' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
        isEditing={true}
        terms={mockTerms}
      />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });

  it('renders term select items', () => {
    const { getAllByTestId } = wrap(
      <AssessmentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={baseFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        isEditing={false}
        terms={mockTerms}
      />
    );
    const items = getAllByTestId('selectitem');
    expect(items.length).toBeGreaterThan(0);
  });
});
