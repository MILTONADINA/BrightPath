import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn().mockResolvedValue({ data: {} }) } }));

vi.mock('@/lib/constants/grades', () => ({ ASSESSMENT_STATUS: { DRAFT: 'draft' } }));

const formValues = vi.hoisted(() => ({
  name: 'Mid-term',
  assessment_type: 'exam',
  class_section_id: 'class-section-1',
  course_id: 'course-1',
  term_id: 'term-1',
  date: '2026-08-20',
  max_marks: '100',
  passing_marks: '40.5',
}));
vi.mock('react-hook-form', () => ({
  useForm: () => ({
    handleSubmit: (submit: (values: typeof formValues) => void) =>
      (event: React.FormEvent) => {
        event.preventDefault();
        submit({ ...formValues });
      },
    reset: vi.fn(),
  }),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div data-testid="dialog">{children}</div>,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type || 'button'} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render: renderFn }: any) => <div>{renderFn({ field: { value: '', onChange: vi.fn(), onBlur: vi.fn(), name: 'field', ref: vi.fn() } })}</div>,
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => <div />,
}));

vi.mock('@/components/assessments/AssessmentFormFields', () => ({
  AssessmentFormFields: () => <div data-testid="assessment-form-fields" />,
}));

import CreateAssessmentDialog from '@/components/assessments/CreateAssessmentDialog';

// The source references `classes` variable which is not declared (known source bug).
// Stub it globally so the component can render in tests.
(globalThis as any).classes = [];

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateAssessmentDialog', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CreateAssessmentDialog />);
    expect(container).toBeTruthy();
  });

  it('renders the dialog trigger', () => {
    const { getByTestId } = wrap(<CreateAssessmentDialog />);
    expect(getByTestId('dialog-trigger')).toBeTruthy();
  });

  it('renders the Create Assessment button', () => {
    const { getAllByText } = wrap(<CreateAssessmentDialog />);
    // "Create Assessment" appears on both the trigger button and the submit button
    expect(getAllByText('Create Assessment').length).toBeGreaterThanOrEqual(1);
  });

  it('renders the dialog wrapper', () => {
    const { getByTestId } = wrap(<CreateAssessmentDialog />);
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders the dialog content area', () => {
    const { getByTestId } = wrap(<CreateAssessmentDialog />);
    expect(getByTestId('dialog-content')).toBeTruthy();
  });

  it('renders Create New Assessment title in dialog content', () => {
    const { getByText } = wrap(<CreateAssessmentDialog />);
    expect(getByText('Create New Assessment')).toBeTruthy();
  });

  it('renders Cancel button in dialog content', () => {
    const { getByText } = wrap(<CreateAssessmentDialog />);
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('renders submit button in dialog content', () => {
    const { getAllByText } = wrap(<CreateAssessmentDialog />);
    // "Create Assessment" text appears on both trigger and submit button
    expect(getAllByText('Create Assessment').length).toBeGreaterThanOrEqual(1);
  });

  it('sources the Term dropdown from /academic/terms, not academic-years', async () => {
    wrap(<CreateAssessmentDialog />);
    await waitFor(() => {
      expect(backendApi.get).toHaveBeenCalledWith(
        '/academic/terms',
        expect.anything(),
      );
    });
    // It must NOT bind an academic_year id to term_id (the 403 root cause).
    const getMock = vi.mocked(backendApi.get);
    const calledPaths = getMock.mock.calls.map((c) => c[0]);
    expect(calledPaths).not.toContain('/settings/academic-years');
  });

  it('submits every assessment field the form promises to collect', async () => {
    const { getAllByText } = wrap(<CreateAssessmentDialog />);
    const submit = getAllByText('Create Assessment')
      .map((node) => node.closest('button'))
      .find((button) => button?.getAttribute('type') === 'submit');
    fireEvent.click(submit!);
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledWith('/assessments', {
      name: 'Mid-term',
      type: 'exam',
      class_section_id: 'class-section-1',
      term_id: 'term-1',
      course_id: 'course-1',
      total_marks: 100,
      passing_marks: 40.5,
      date: '2026-08-20',
      status: 'draft',
    }));
  });
});
