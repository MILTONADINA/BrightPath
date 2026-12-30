import { beforeEach, describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

const studentFx = vi.hoisted(() => ({ state: { value: {} as any }, refetch: vi.fn() }));
vi.mock('@/hooks/queries/useStudents', () => ({ useStudents: () => studentFx.state.value }));

const createCareerAssessment = vi.fn();
vi.mock('@/lib/api/institution', () => ({
  createCareerAssessment: (...args: unknown[]) => createCareerAssessment(...args),
}));

// Capture props passed to the mocked Select / Button so the test can drive the
// internal form-state callbacks (onValueChange) and submit handler (onClick).
const selectProps: Record<string, any>[] = [];
const buttonProps: Record<string, any>[] = [];

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => {
    buttonProps.push(props);
    return (
      <div data-testid="button" {...props}>
        {children}
      </div>
    );
  },
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => (
    <div data-testid="input" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => (
    <div data-testid="label" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => (
    <div data-testid="textarea" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => {
    selectProps.push(props);
    return (
      <div data-testid="select" {...props}>
        {children}
      </div>
    );
  },
  SelectContent: ({ children, ...props }: any) => (
    <div data-testid="selectcontent" {...props}>
      {children}
    </div>
  ),
  SelectItem: ({ children, ...props }: any) => (
    <div data-testid="selectitem" {...props}>
      {children}
    </div>
  ),
  SelectTrigger: ({ children, ...props }: any) => (
    <div data-testid="selecttrigger" {...props}>
      {children}
    </div>
  ),
  SelectValue: ({ children, ...props }: any) => (
    <div data-testid="selectvalue" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => (
    <div data-testid="dialog" {...props}>
      {children}
    </div>
  ),
  DialogContent: ({ children, ...props }: any) => (
    <div data-testid="dialogcontent" {...props}>
      {children}
    </div>
  ),
  DialogDescription: ({ children, ...props }: any) => (
    <div data-testid="dialogdescription" {...props}>
      {children}
    </div>
  ),
  DialogFooter: ({ children, ...props }: any) => (
    <div data-testid="dialogfooter" {...props}>
      {children}
    </div>
  ),
  DialogHeader: ({ children, ...props }: any) => (
    <div data-testid="dialogheader" {...props}>
      {children}
    </div>
  ),
  DialogTitle: ({ children, ...props }: any) => (
    <div data-testid="dialogtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CareerSessionDialog from '@/components/secondary/CareerSessionDialog';
import { act } from 'react';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CareerSessionDialog', () => {
  beforeEach(() => {
    selectProps.length = 0;
    buttonProps.length = 0;
    studentFx.refetch.mockClear();
    studentFx.state.value = {
      data: [{ id: 'stu-1', first_name: 'Ada', last_name: 'Obi' }],
      isLoading: false,
      isError: false,
      error: null,
      refetch: studentFx.refetch,
    };
  });
  afterEach(() => vi.useRealTimers());

  it('lists the loaded students as selectable options and enables Save Session', () => {
    wrap(<CareerSessionDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('New Counseling Session')).toBeTruthy();
    expect(screen.getByText('Ada Obi').getAttribute('value')).toBe('stu-1');
    expect(screen.queryByText('No students found')).toBeNull();
    expect(screen.queryByText('Students unavailable')).toBeNull();
    expect(screen.getByText('Save Session')).toBeTruthy();
    expect(buttonProps[buttonProps.length - 1].disabled).toBe(false);
  });

  it('shows "No students found" when the student directory is empty', () => {
    studentFx.state.value = { ...studentFx.state.value, data: [] };
    wrap(<CareerSessionDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('No students found')).toBeTruthy();
    expect(screen.queryByText('Ada Obi')).toBeNull();
  });

  it('renders a student-directory failure and disables Save instead of showing an empty selector', () => {
    studentFx.state.value = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('offline'),
      refetch: studentFx.refetch,
    };
    wrap(<CareerSessionDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Students unavailable')).toBeTruthy();
    expect(screen.queryByText('No students available')).toBeNull();
    expect(buttonProps[buttonProps.length - 1].disabled).toBe(true);
  });

  it('defaults career_assessments.assessment_date to the tenant day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const { getAllByTestId } = wrap(<CareerSessionDialog open onOpenChange={vi.fn()} />);
    const dateInput = getAllByTestId('input').find((node) => node.getAttribute('type') === 'date');
    expect(dateInput).toHaveAttribute('value', '2026-08-22');
  });

  it('submits without conducted_by (server derives the counselor)', async () => {
    selectProps.length = 0;
    buttonProps.length = 0;
    createCareerAssessment.mockReset();
    wrap(<CareerSessionDialog open onOpenChange={vi.fn()} />);

    // First Select = student, second Select = session type.
    act(() => {
      selectProps[0].onValueChange('stu-1');
      selectProps[1].onValueChange('counselor_session');
    });

    // The Save button is the last Button rendered (Cancel is first).
    const saveBtn = buttonProps[buttonProps.length - 1];
    await act(async () => {
      saveBtn.onClick();
    });

    expect(createCareerAssessment).toHaveBeenCalledTimes(1);
    const payload = createCareerAssessment.mock.calls[0][0];
    expect(payload).not.toHaveProperty('conducted_by');
    expect(payload).toMatchObject({
      student_id: 'stu-1',
      assessment_type: 'counselor_session',
    });
  });
});
