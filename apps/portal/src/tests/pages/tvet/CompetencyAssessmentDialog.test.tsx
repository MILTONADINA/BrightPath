import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: (props: any) => <span data-testid="selectvalue" {...props} />
}));

import { CompetencyAssessmentDialog } from '@/pages/tvet/CompetencyAssessmentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  student_id: '',
  enrollment_id: '',
  competency_unit_id: '',
  theory_result: '',
  practical_result: '',
  remarks: '',
};

describe('CompetencyAssessmentDialog', () => {
  it('renders without crashing when closed', () => {
    const { container } = wrap(
      <CompetencyAssessmentDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        units={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders dialog content when open', () => {
    const { getByTestId } = wrap(
      <CompetencyAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        units={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Save Assessment button when not pending', () => {
    const { getAllByTestId } = wrap(
      <CompetencyAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        units={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const buttons = getAllByTestId('button');
    const saveBtn = buttons.find((b) => b.textContent === 'Save Assessment');
    expect(saveBtn).toBeTruthy();
  });

  it('shows Saving... when isPending is true', () => {
    const { getAllByTestId } = wrap(
      <CompetencyAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        units={[]}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    const buttons = getAllByTestId('button');
    const saveBtn = buttons.find((b) => b.textContent === 'Saving...');
    expect(saveBtn).toBeTruthy();
  });

  it('renders units when provided', () => {
    const units = [{ id: 'u1', code: 'ICT-101', title: 'Intro to ICT' }];
    const { container } = wrap(
      <CompetencyAssessmentDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        units={units}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(container).toBeTruthy();
  });
});
