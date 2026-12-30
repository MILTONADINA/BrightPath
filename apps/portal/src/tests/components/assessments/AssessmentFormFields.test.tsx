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

import { AssessmentFormFields } from '@/components/assessments/AssessmentFormFields';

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

const mockClasses = [
  { id: 's1', name: 'Grade 7A' },
  { id: 's2', name: 'Grade 7B' },
];

const mockCourses = [
  { id: 'c1', name: 'Mathematics', code: 'MATH101' },
  { id: 'c2', name: 'English', code: 'ENG101' },
];

const mockTerms = [
  { id: 't1', name: 'Term 1' },
  { id: 't2', name: 'Term 2' },
];

const renderFields = (
  overrides: Partial<Record<'classes' | 'courses' | 'terms', unknown>> = {},
) =>
  wrap(
    <AssessmentFormFields
      form={mockForm}
      classes={(overrides.classes ?? mockClasses) as never}
      courses={(overrides.courses ?? mockCourses) as never}
      terms={(overrides.terms ?? mockTerms) as never}
    />,
  );

describe('AssessmentFormFields', () => {
  // Root-cause regression guard: the primary fields (name, type, class, course)
  // were previously dropped from the extracted component, leaving the create
  // form un-submittable (required zod fields with no inputs).
  it('renders all primary field labels so the form is submittable', () => {
    const { getByText } = renderFields();
    expect(getByText('Assessment Name')).toBeTruthy();
    expect(getByText('Type')).toBeTruthy();
    expect(getByText('Class')).toBeTruthy();
    expect(getByText('Course')).toBeTruthy();
  });

  it('renders class options sourced from the classes prop', () => {
    const { getByText } = renderFields();
    expect(getByText('Grade 7A')).toBeTruthy();
    expect(getByText('Grade 7B')).toBeTruthy();
  });

  it('renders course options sourced from the courses prop', () => {
    const { getByText } = renderFields();
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('English')).toBeTruthy();
  });

  it('renders backend-accepted assessment type options', () => {
    const { getByText } = renderFields();
    // Must match the backend AssessmentType enum (ASSESSMENT_TYPES).
    expect(getByText('Exam')).toBeTruthy();
    expect(getByText('Quiz')).toBeTruthy();
    expect(getByText('Assignment')).toBeTruthy();
  });

  it('renders the Term label', () => {
    const { getByText } = renderFields();
    expect(getByText('Term')).toBeTruthy();
  });

  it('renders the Date label', () => {
    const { getByText } = renderFields();
    expect(getByText('Date')).toBeTruthy();
  });

  it('renders Total Marks label', () => {
    const { getByText } = renderFields();
    expect(getByText('Total Marks')).toBeTruthy();
  });

  it('renders Passing Marks label', () => {
    const { getByText } = renderFields();
    expect(getByText('Passing Marks')).toBeTruthy();
  });

  it('renders term options in select', () => {
    const { getByText } = renderFields();
    expect(getByText('Term 1')).toBeTruthy();
    expect(getByText('Term 2')).toBeTruthy();
  });

  it('renders labels but no class/course/term options when the option lists are undefined', () => {
    const { getByText, queryByText } = wrap(
      <AssessmentFormFields form={mockForm} classes={undefined} courses={undefined} terms={undefined} />,
    );
    expect(getByText('Class')).toBeInTheDocument();
    expect(getByText('Course')).toBeInTheDocument();
    expect(queryByText('Grade 7A')).toBeNull();
    expect(queryByText('Mathematics')).toBeNull();
    expect(queryByText('Term 1')).toBeNull();
    expect(getByText('Exam')).toBeInTheDocument();
  });

  it('renders date input field', () => {
    const { getAllByTestId } = renderFields();
    const inputs = getAllByTestId('input');
    expect(inputs.length).toBeGreaterThan(0);
  });
});
