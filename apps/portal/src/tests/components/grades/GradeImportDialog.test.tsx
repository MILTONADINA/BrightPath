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

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/excel-utils', () => ({
  readExcelFile: vi.fn().mockResolvedValue({ data: [] }),
  exportTemplateToExcel: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, accept, disabled, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      value={value}
      onChange={onChange}
      type={type}
      accept={accept}
      disabled={disabled}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => <div data-testid="alert" data-variant={variant} {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('./ValidationResultsPanel', () => ({
  ValidationResultsPanel: ({ validationResult }: any) => (
    <div data-testid="validation-panel" data-valid={validationResult?.valid} />
  ),
}));

vi.mock('./gradeValidation', () => ({
  validateGrades: vi.fn().mockReturnValue({ valid: true, errors: [], warnings: [], data: [] }),
}));

import { GradeImportDialog } from '@/components/grades/GradeImportDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  assessmentId: 'assess-1',
  totalMarks: 100,
  passingMarks: 50,
  students: [
    { id: 'stu-1', name: 'Alice', admissionNumber: 'STU001' },
    { id: 'stu-2', name: 'Bob', admissionNumber: 'STU002' },
  ],
  onImportSuccess: vi.fn(),
};

describe('GradeImportDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(<GradeImportDialog {...defaultProps} open={false} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Import Grades from Excel title', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByText('Import Grades from Excel')).toBeTruthy();
  });

  it('shows max marks in description', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByText(/Maximum 100 marks/)).toBeTruthy();
  });

  it('renders file upload input', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByTestId('input-file-upload')).toBeTruthy();
  });

  it('file input accepts xlsx csv', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    const input = screen.getByTestId('input-file-upload') as HTMLInputElement;
    expect(input.accept).toContain('.xlsx');
  });

  it('renders Upload File label', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByText('Upload File')).toBeTruthy();
  });

  it('renders alert with download template tip', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows Download Template button', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByText('Download Template')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<GradeImportDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not show Validate File button initially (no file selected)', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.queryByText('Validate File')).toBeNull();
  });

  it('does not show validation panel initially', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.queryByTestId('validation-panel')).toBeNull();
  });

  it('renders dialog footer', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog-footer')).toBeTruthy();
  });

  it('shows template download hint text', () => {
    wrap(<GradeImportDialog {...defaultProps} />);
    expect(screen.getByText(/Need help/)).toBeTruthy();
  });
});
