import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => (
    <div data-testid="alert" data-variant={variant || 'default'} {...props}>{children}</div>
  ),
  AlertDescription: ({ children, ...props }: any) => (
    <div data-testid="alert-description" {...props}>{children}</div>
  ),
}));

import { ValidationResultsPanel } from '@/components/grades/ValidationResultsPanel';
import type { ValidationResult, ValidatedGradeRow } from '@/components/grades/gradeValidation';

const gradeRow = (student_id: string): ValidatedGradeRow => ({
  student_id,
  assessment_id: 'a1',
  score: 80,
  remarks: null,
  studentName: 'Student',
  admissionNumber: 'ADM-1',
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const makeResult = (overrides: Partial<ValidationResult> = {}): ValidationResult => ({
  valid: true,
  errors: [],
  warnings: [],
  data: [],
  ...overrides,
});

describe('ValidationResultsPanel', () => {
  it('renders nothing visible for empty valid result with no data', () => {
    const { container } = wrap(<ValidationResultsPanel validationResult={makeResult()} />);
    expect(container.querySelector('[data-testid="alert"]')).toBeNull();
  });

  it('shows success alert when valid with data', () => {
    const result = makeResult({ valid: true, data: [gradeRow('s1')] });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Ready to import 1 grade/)).toBeTruthy();
  });

  it('pluralizes grades correctly for multiple records', () => {
    const result = makeResult({ valid: true, data: [gradeRow('s1'), gradeRow('s2')] });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Ready to import 2 grades/)).toBeTruthy();
  });

  it('shows error alert when errors present', () => {
    const result = makeResult({
      valid: false,
      errors: [{
        row: 2,
        field: 'Score',
        value: 'abc',
        message: 'Invalid score format',
        suggestion: 'Enter a number',
      }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Error/)).toBeTruthy();
  });

  it('shows error count in heading', () => {
    const result = makeResult({
      valid: false,
      errors: [
        { row: 2, field: 'Score', value: 'x', message: 'Bad', suggestion: 'Fix it' },
        { row: 3, field: 'Score', value: 'y', message: 'Also bad', suggestion: 'Fix it too' },
      ],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/2 Error/)).toBeTruthy();
  });

  it('shows row number for each error', () => {
    const result = makeResult({
      valid: false,
      errors: [{ row: 5, field: 'Admission Number', value: '', message: 'Missing', suggestion: 'Add it' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Row 5:/)).toBeTruthy();
  });

  it('shows error message', () => {
    const result = makeResult({
      valid: false,
      errors: [{ row: 2, field: 'Score', value: -1, message: 'Score cannot be negative', suggestion: 'Use 0 or higher' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Score cannot be negative/)).toBeTruthy();
  });

  it('shows warning alert when warnings present', () => {
    const result = makeResult({
      warnings: [{ row: 3, field: 'Score', value: '', message: 'Score is empty', suggestion: 'Add a score' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Warning/)).toBeTruthy();
  });

  it('shows warning count', () => {
    const result = makeResult({
      warnings: [
        { row: 2, field: 'Name', value: 'Wrong', message: 'Name mismatch', suggestion: 'Check name' },
        { row: 4, field: 'Name', value: 'Wrong2', message: 'Name mismatch 2', suggestion: 'Check name 2' },
      ],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/2 Warning/)).toBeTruthy();
  });

  it('shows error suggestion text', () => {
    const result = makeResult({
      valid: false,
      errors: [{ row: 2, field: 'Score', value: 999, message: 'Exceeds max', suggestion: 'Use value below 100' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Use value below 100/)).toBeTruthy();
  });

  it('shows field label in error detail', () => {
    const result = makeResult({
      valid: false,
      errors: [{ row: 2, field: 'Admission Number', value: 'BAD', message: 'Not found', suggestion: 'Check it' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Field:/)).toBeTruthy();
    expect(screen.getByText(/Admission Number/)).toBeTruthy();
  });

  it('shows success description text', () => {
    const result = makeResult({ valid: true, data: [gradeRow('s1')] });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Import Grades/)).toBeTruthy();
  });

  it('renders error destructive alert', () => {
    const result = makeResult({
      valid: false,
      errors: [{ row: 2, field: 'Score', value: null, message: 'Invalid', suggestion: 'Fix' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    const alerts = screen.getAllByTestId('alert');
    const destructive = alerts.find(a => a.getAttribute('data-variant') === 'destructive');
    expect(destructive).toBeTruthy();
  });

  it('renders warning row number', () => {
    const result = makeResult({
      warnings: [{ row: 7, field: 'Score', value: '', message: 'Empty score', suggestion: 'Add score' }],
    });
    wrap(<ValidationResultsPanel validationResult={result} />);
    expect(screen.getByText(/Row 7:/)).toBeTruthy();
  });
});
