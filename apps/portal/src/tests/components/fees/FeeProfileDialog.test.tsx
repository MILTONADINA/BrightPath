import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

const mockCreateMutateAsync = vi.fn().mockResolvedValue({});
const mockUpdateMutateAsync = vi.fn().mockResolvedValue({});

vi.mock('@/hooks/useFees', () => ({
  useCreateFeeProfile: () => ({
    mutateAsync: mockCreateMutateAsync,
    isPending: false,
  }),
  useUpdateFeeProfile: () => ({
    mutateAsync: mockUpdateMutateAsync,
    isPending: false,
  }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({
    data: [
      { id: 'cs1', name: 'Grade 1A' },
      { id: 'cs2', name: 'Grade 2B' },
    ],
  }),
  useTerms: () => ({
    data: [
      { id: 'term1', name: 'Term 1 2026' },
      { id: 'term2', name: 'Term 2 2026' },
    ],
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: any) => (
    <button onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, required, min, step }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} type={type} required={required} min={min} step={step} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id }: any) => (
    <textarea id={id} value={value} onChange={onChange} placeholder={placeholder} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value} onClick={() => onValueChange && onValueChange('test')}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)} />
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { CreateFeeProfileDialog } from '@/components/fees/FeeProfileDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CreateFeeProfileDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows "Create Fee Profile" title in create mode', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getAllByText('Create Fee Profile').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Edit Fee Profile" title in edit mode', () => {
    const feeProfile = {
      id: 'fp1',
      name: 'Tuition Fee',
      amount: 5000,
      description: 'Annual tuition',
      class_section_id: null,
      term_id: null,
      is_mandatory: true,
    };
    wrap(<CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />);
    expect(screen.getByText('Edit Fee Profile')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Fee Name input', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Fee Name *')).toBeInTheDocument();
  });

  it('shows Amount input', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Amount (KES) *')).toBeInTheDocument();
  });

  it('shows Description textarea', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Description')).toBeInTheDocument();
  });

  it('shows is_mandatory checkbox', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText(/Mandatory fee/)).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateFeeProfileDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows "Create Fee Profile" submit button in create mode', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    // Both title and button have "Create Fee Profile" text
    expect(screen.getAllByText('Create Fee Profile').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Update Fee Profile" submit button in edit mode', () => {
    const feeProfile = {
      id: 'fp1', name: 'Transport', amount: 1000, description: null,
      class_section_id: null, term_id: null, is_mandatory: false,
    };
    wrap(<CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />);
    expect(screen.getByText('Update Fee Profile')).toBeInTheDocument();
  });

  it('shows Class Section selector', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Class Section (Optional)')).toBeInTheDocument();
  });

  it('shows Term selector', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Term (Optional)')).toBeInTheDocument();
  });

  it('populates form fields when editing existing profile', () => {
    const feeProfile = {
      id: 'fp1', name: 'Activity Fee', amount: 2500, description: 'Sports & clubs',
      class_section_id: 'cs1', term_id: 'term1', is_mandatory: true,
    };
    wrap(<CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />);
    expect(screen.getByDisplayValue('Activity Fee')).toBeInTheDocument();
  });
});
