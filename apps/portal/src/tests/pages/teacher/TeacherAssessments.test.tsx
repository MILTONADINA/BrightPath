import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, act, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/pages/teacher/TeacherAssessmentsStatCards', () => ({
  TeacherAssessmentsStatCards: (props: any) => <div data-testid="TeacherAssessmentsStatCards">{props.children || 'TeacherAssessmentsStatCards'}</div>
}));

vi.mock('@/pages/teacher/AssessmentsList', () => ({
  AssessmentsList: (props: any) => <div data-testid="AssessmentsList">{props.children || 'AssessmentsList'}</div>
}));

// Capture the dialog's props so the test can populate the form and submit.
let capturedOnSubmit: (() => void) | undefined;
let capturedOnFormDataChange: ((next: any) => void) | undefined;
let capturedFormData: any;
vi.mock('@/pages/teacher/CreateAssessmentDialog', () => ({
  CreateAssessmentDialog: (props: any) => {
    capturedOnSubmit = props.onSubmit;
    capturedOnFormDataChange = props.onFormDataChange;
    capturedFormData = props.formData;
    return <div data-testid="CreateAssessmentDialog">{props.children || 'CreateAssessmentDialog'}</div>;
  }
}));

const createMutate = vi.fn();

// currentTerm is intentionally undefined to exercise the no-active-term path.
vi.mock('@/hooks/useTeacher', () => ({
  useStaffRecord: () => ({ data: { id: 'staff1' } }),
  useTeacherClassSubjects: () => ({ data: [], isLoading: false }),
  useTeacherClassesFromTimetable: () => ({ data: [], isLoading: false }),
  useCurrentTerm: () => ({ data: undefined }),
}));

vi.mock('@/hooks/useAssessmentsManager', () => ({
  useAssessmentsForManager: () => ({ data: [], isLoading: false }),
  useCreateAssessment: () => ({ mutate: createMutate, isPending: false }),
  useDeleteAssessment: () => ({ mutate: vi.fn() }),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import TeacherAssessments from '@/pages/teacher/TeacherAssessments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TeacherAssessments', () => {
  afterEach(() => vi.useRealTimers());

  it('renders without crashing', () => {
    const { container } = wrap(<TeacherAssessments />);
    expect(container).toBeTruthy();
  });

  it('opens with assessments.due_date on the tenant day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const { getByText } = wrap(<TeacherAssessments />);
    fireEvent.click(getByText('Create Assessment'));
    expect(capturedFormData.date).toBe('2026-08-22');
  });

  it('sends term_id as undefined (not empty string) when no current term exists', async () => {
    createMutate.mockClear();
    wrap(<TeacherAssessments />);
    expect(capturedOnFormDataChange).toBeTypeOf('function');

    // Satisfy the required-field guard (name/course_id/class_id) so handleCreate
    // proceeds to build the payload. currentTerm is mocked undefined.
    await act(async () => {
      capturedOnFormDataChange?.({
        ...capturedFormData,
        name: 'Mid-term Quiz',
        course_id: 'course-1',
        class_id: 'class-1',
      });
    });

    await act(async () => {
      capturedOnSubmit?.();
    });

    expect(createMutate).toHaveBeenCalledTimes(1);
    const payload = createMutate.mock.calls[0][0];
    // The fix: empty/unset term must serialize to undefined so class-validator's
    // @IsOptional skips @IsUUID — sending "" would make @IsUUID fail with a 400.
    expect(payload.term_id).toBeUndefined();
    expect(payload.term_id).not.toBe('');
  });
});
