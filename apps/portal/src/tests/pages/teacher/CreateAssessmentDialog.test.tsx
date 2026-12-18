import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

import { CreateAssessmentDialog } from '@/pages/teacher/CreateAssessmentDialog';

const defaultFormData = {
  name: '',
  assessment_type: 'exam',
  total_marks: 100,
  date: '',
  course_id: '',
  class_id: '',
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateAssessmentDialog', () => {
  it('passes open=false through to the dialog, so no form is shown while closed', () => {
    const { queryByTestId, queryByText } = wrap(
      <CreateAssessmentDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        courses={undefined}
        classes={undefined}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryByText('Create Assessment')).toBeNull();
  });

  it('renders dialog content when open', () => {
    const { getAllByText } = wrap(
      <CreateAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        courses={[{ id: 'c1', name: 'Math', code: 'MTH' }]}
        classes={[{ id: 'cl1', name: 'Grade 5A' }]}
      />
    );
    expect(getAllByText('Create Assessment').length).toBeGreaterThan(0);
  });

  it('shows creating state when isPending', () => {
    const { getByText } = wrap(
      <CreateAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
        courses={[]}
        classes={[]}
      />
    );
    expect(getByText('Creating...')).toBeTruthy();
  });

  it('offers only backend-accepted assessment types (no classwork/homework/test)', () => {
    const { getAllByTestId } = wrap(
      <CreateAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        courses={[]}
        classes={[]}
      />
    );
    // The type dropdown is rendered from the canonical ASSESSMENT_TYPES list.
    const values = getAllByTestId('select-item').map((el) => el.getAttribute('data-value'));
    // Invalid enum values that the backend @IsEnum(AssessmentType) rejects must be gone.
    expect(values).not.toContain('classwork');
    expect(values).not.toContain('homework');
    expect(values).not.toContain('test');
    // Canonical values are present.
    expect(values).toContain('exam');
    expect(values).toContain('quiz');
    expect(values).toContain('assignment');
    expect(values).toContain('project');
    expect(values).toContain('cat');
    expect(values).toContain('midterm');
    expect(values).toContain('final');
  });
});
