import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, ...p }: any) => <input onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, ...p }: any) => <textarea onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div onClick={() => onValueChange?.('Agriculture')}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

import { PracticalAssessmentCreateDialog } from '@/pages/jss/PracticalAssessmentCreateDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  subject: '',
  assessment_name: '',
  description: '',
  max_score: 100,
  skills_assessed: '',
  assessment_date: '2026-04-11',
};

describe('PracticalAssessmentCreateDialog', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('Create Practical Assessment')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(
      <PracticalAssessmentCreateDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders form fields', () => {
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Subject')).toBeTruthy();
    expect(screen.getByText('Assessment Name')).toBeTruthy();
    expect(screen.getByText('Max Score')).toBeTruthy();
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('submit button is disabled when subject and assessment_name are empty', () => {
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Assessment').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('submit button is enabled when subject and name are provided', () => {
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultFormData, subject: 'Agriculture', assessment_name: 'Crop Planting' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Assessment').closest('button');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('shows Creating... when isPending=true', () => {
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultFormData, subject: 'Agriculture', assessment_name: 'Crop Planting' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('calls onSubmit when button clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultFormData, subject: 'Agriculture', assessment_name: 'Crop Planting' }}
        onFormDataChange={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Create Assessment'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <PracticalAssessmentCreateDialog
        open={true}
        onOpenChange={onOpenChange}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
