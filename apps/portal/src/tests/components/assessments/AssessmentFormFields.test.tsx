import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/form', () => ({
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render: renderFn }: any) => <div>{renderFn({ field: { value: '', onChange: vi.fn(), onBlur: vi.fn(), name: 'field', ref: vi.fn() } })}</div>,
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => <div />,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <button type="button">{children}</button>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { AssessmentFormExtraFields } from '@/components/assessments/AssessmentFormFields';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockForm = {
  control: {},
  handleSubmit: vi.fn(),
  register: vi.fn(),
  formState: { errors: {} },
  setValue: vi.fn(),
  getValues: vi.fn(),
  watch: vi.fn(),
  reset: vi.fn(),
} as any;

const mockCourses = [
  { id: 'c1', name: 'Mathematics', code: 'MATH101' },
  { id: 'c2', name: 'English', code: 'ENG101' },
];

const mockTerms = [
  { id: 't1', name: 'Term 1' },
  { id: 't2', name: 'Term 2' },
];

describe('AssessmentFormExtraFields', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    expect(container).toBeTruthy();
  });

  it('renders the Term label', () => {
    const { getByText } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    expect(getByText('Term')).toBeTruthy();
  });

  it('renders the Date label', () => {
    const { getByText } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    expect(getByText('Date')).toBeTruthy();
  });

  it('renders Total Marks label', () => {
    const { getByText } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    expect(getByText('Total Marks')).toBeTruthy();
  });

  it('renders Passing Marks label', () => {
    const { getByText } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    expect(getByText('Passing Marks')).toBeTruthy();
  });

  it('renders term options in select', () => {
    const { getByText } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    expect(getByText('Term 1')).toBeTruthy();
    expect(getByText('Term 2')).toBeTruthy();
  });

  it('renders with undefined terms gracefully', () => {
    const { container } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={undefined} terms={undefined} />
    );
    expect(container).toBeTruthy();
  });

  it('renders date input field', () => {
    const { getAllByTestId } = wrap(
      <AssessmentFormExtraFields form={mockForm} courses={mockCourses} terms={mockTerms} />
    );
    const inputs = getAllByTestId('input');
    expect(inputs.length).toBeGreaterThan(0);
  });
});
