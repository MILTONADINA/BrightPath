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

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, min, max, required, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      value={value}
      onChange={onChange}
      type={type}
      min={min}
      max={max}
      required={required}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

import { AssessmentMarksFields } from '@/components/grades/AssessmentMarksFields';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  date: '2025-01-15',
  totalMarks: 100,
  passingMarks: 50,
  onDateChange: vi.fn(),
  onTotalMarksChange: vi.fn(),
  onPassingMarksChange: vi.fn(),
};

describe('AssessmentMarksFields', () => {
  it('renders the Date label', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    expect(screen.getByText('Date')).toBeTruthy();
  });

  it('renders the Total Marks label', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    expect(screen.getByText('Total Marks *')).toBeTruthy();
  });

  it('renders the Passing Marks label', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    expect(screen.getByText('Passing Marks')).toBeTruthy();
  });

  it('renders date input with correct value', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    const input = screen.getByTestId('input-date');
    expect(input).toBeTruthy();
    expect((input as HTMLInputElement).value).toBe('2025-01-15');
  });

  it('renders total marks input with correct value', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    const input = screen.getByTestId('input-total_marks');
    expect((input as HTMLInputElement).value).toBe('100');
  });

  it('renders passing marks input with correct value', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    const input = screen.getByTestId('input-passing_marks');
    expect((input as HTMLInputElement).value).toBe('50');
  });

  it('calls onDateChange when date input changes', () => {
    const onDateChange = vi.fn();
    wrap(<AssessmentMarksFields {...defaultProps} onDateChange={onDateChange} />);
    const input = screen.getByTestId('input-date');
    fireEvent.change(input, { target: { value: '2025-02-01' } });
    expect(onDateChange).toHaveBeenCalledWith('2025-02-01');
  });

  it('calls onTotalMarksChange when total marks input changes', () => {
    const onTotalMarksChange = vi.fn();
    wrap(<AssessmentMarksFields {...defaultProps} onTotalMarksChange={onTotalMarksChange} />);
    const input = screen.getByTestId('input-total_marks');
    fireEvent.change(input, { target: { value: '200' } });
    expect(onTotalMarksChange).toHaveBeenCalledWith(200);
  });

  it('calls onPassingMarksChange when passing marks input changes', () => {
    const onPassingMarksChange = vi.fn();
    wrap(<AssessmentMarksFields {...defaultProps} onPassingMarksChange={onPassingMarksChange} />);
    const input = screen.getByTestId('input-passing_marks');
    fireEvent.change(input, { target: { value: '60' } });
    expect(onPassingMarksChange).toHaveBeenCalledWith(60);
  });

  it('total marks input is required', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    const input = screen.getByTestId('input-total_marks') as HTMLInputElement;
    expect(input.required).toBe(true);
  });

  it('passing marks max equals totalMarks', () => {
    wrap(<AssessmentMarksFields {...defaultProps} totalMarks={80} />);
    const input = screen.getByTestId('input-passing_marks') as HTMLInputElement;
    expect(input.max).toBe('80');
  });

  it('date input type is date', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    const input = screen.getByTestId('input-date') as HTMLInputElement;
    expect(input.type).toBe('date');
  });

  it('total marks input type is number', () => {
    wrap(<AssessmentMarksFields {...defaultProps} />);
    const input = screen.getByTestId('input-total_marks') as HTMLInputElement;
    expect(input.type).toBe('number');
  });

  it('clamps total marks change to valid range (min 1)', () => {
    const onTotalMarksChange = vi.fn();
    wrap(<AssessmentMarksFields {...defaultProps} onTotalMarksChange={onTotalMarksChange} />);
    const input = screen.getByTestId('input-total_marks');
    fireEvent.change(input, { target: { value: '0' } });
    expect(onTotalMarksChange).toHaveBeenCalledWith(1);
  });

  it('clamps total marks change to valid range (max 1000)', () => {
    const onTotalMarksChange = vi.fn();
    wrap(<AssessmentMarksFields {...defaultProps} onTotalMarksChange={onTotalMarksChange} />);
    const input = screen.getByTestId('input-total_marks');
    fireEvent.change(input, { target: { value: '9999' } });
    expect(onTotalMarksChange).toHaveBeenCalledWith(1000);
  });
});
