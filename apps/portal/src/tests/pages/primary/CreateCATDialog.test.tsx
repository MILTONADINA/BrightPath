import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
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
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, ...props }: any) => open ? <div data-testid="dialog" {...props}>{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

import { CreateCATDialog } from '@/pages/primary/CreateCATDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockFormData = {
  name: '',
  classId: '',
  subjectId: '',
  assessmentDate: '',
  maxScore: '',
};

const mockClasses = [
  { id: 'cls1', name: 'Class 4A' },
  { id: 'cls2', name: 'Class 5B' },
];

const mockSubjects = [
  { id: 'sub-uuid-1', name: 'Mathematics' },
  { id: 'sub-uuid-2', name: 'Kiswahili' },
];

describe('CreateCATDialog', () => {
  it('renders no dialog content when open=false', () => {
    const { queryByText } = wrap(
      <CreateCATDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(queryByText('Create New CAT')).toBeNull();
    expect(queryByText('Create CAT')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    const { getByTestId } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Create New CAT title', () => {
    const { getByText } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByText('Create New CAT')).toBeTruthy();
  });

  it('renders form field labels', () => {
    const { getByText } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByText('CAT Name *')).toBeTruthy();
    expect(getByText('Class *')).toBeTruthy();
    expect(getByText('Subject *')).toBeTruthy();
    expect(getByText('Assessment Date')).toBeTruthy();
    expect(getByText('Max Score')).toBeTruthy();
  });

  it('shows Create CAT button when not pending', () => {
    const { getByText } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByText('Create CAT')).toBeTruthy();
  });

  it('shows Creating... when isPending=true', () => {
    const { getByText } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByText('Creating...')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    const { getByText } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('drives the subject options from the subjects prop (real UUIDs, not hardcoded values)', () => {
    const { getByText, queryByText } = wrap(
      <CreateCATDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={mockFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        classes={mockClasses}
        subjects={mockSubjects}
      />
    );
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('Kiswahili')).toBeTruthy();
    // The old hardcoded "Social Studies"/"Science" options are gone.
    expect(queryByText('Social Studies')).toBeNull();
  });
});
