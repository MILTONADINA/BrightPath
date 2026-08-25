import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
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
    user: { id: 'u1' },
  }),
}));

const studentFx = vi.hoisted(() => ({
  state: { value: { data: [], isLoading: false, error: null, refetch: vi.fn() } as any },
}));
vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => studentFx.state.value,
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

const { fetchUniversityApplications } = vi.hoisted(() => ({
  fetchUniversityApplications: vi.fn(),
}));

vi.mock('@/lib/api/institution', () => ({
  fetchUniversityApplications,
  createUniversityApplication: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/secondary/ApplicationDialog.types', () => ({
  EMPTY_APPLICATION_FORM: (date: string) => ({
    studentId: '',
    universityName: '',
    country: '',
    programApplied: '',
    applicationDate: date,
    applicationRef: '',
  }),
}));
const applicationDialogFx = vi.hoisted(() => ({ props: [] as any[] }));
vi.mock('@/components/secondary/ApplicationDialog', () => ({
  default: (props: any) => {
    applicationDialogFx.props.push(props);
    return (
      <div
        data-testid="applicationdialog"
        data-open={props.open}
        data-application-date={props.formData.applicationDate}
      >
        {props.studentsError && <button onClick={props.onRetryStudents}>Retry students</button>}
      </div>
    );
  },
}));

// Capture the props passed to the detail dialog so we can assert it is wired/opened.
const detailDialogProps: Array<{ open: boolean }> = [];
vi.mock('@/components/secondary/ApplicationDetailDialog', () => ({
  default: (props: any) => {
    detailDialogProps.push({ open: props.open });
    return <div data-testid="applicationdetaildialog" data-open={String(props.open)} />;
  },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => (
    <div data-testid="select" {...props}>
      {children}
    </div>
  ),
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
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => (
    <div data-testid="table" {...props}>
      {children}
    </div>
  ),
  TableBody: ({ children, ...props }: any) => (
    <div data-testid="tablebody" {...props}>
      {children}
    </div>
  ),
  TableCell: ({ children, ...props }: any) => (
    <div data-testid="tablecell" {...props}>
      {children}
    </div>
  ),
  TableHead: ({ children, ...props }: any) => (
    <div data-testid="tablehead" {...props}>
      {children}
    </div>
  ),
  TableHeader: ({ children, ...props }: any) => (
    <div data-testid="tableheader" {...props}>
      {children}
    </div>
  ),
  TableRow: ({ children, ...props }: any) => (
    <div data-testid="tablerow" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => (
    <div data-testid="tabs" {...props}>
      {children}
    </div>
  ),
  TabsContent: ({ children, ...props }: any) => (
    <div data-testid="tabscontent" {...props}>
      {children}
    </div>
  ),
  TabsList: ({ children, ...props }: any) => (
    <div data-testid="tabslist" {...props}>
      {children}
    </div>
  ),
  TabsTrigger: ({ children, ...props }: any) => (
    <div data-testid="tabstrigger" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loadingspinner" />,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => (
    <div data-testid="errorstate" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ ...props }: any) => <div data-testid="emptystate" {...props} />,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import UniversityApplications from '@/pages/secondary/UniversityApplications';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

const sampleApp = {
  id: 'app1',
  tenant_id: 't1',
  student_id: 's1',
  university_name: 'University of Nairobi',
  country: 'Kenya',
  program_applied: 'BSc Computer Science',
  application_date: '2026-01-15',
  status: 'submitted',
  created_at: '2026-01-15',
  updated_at: '2026-01-15',
};

describe('UniversityApplications', () => {
  beforeEach(() => {
    detailDialogProps.length = 0;
    applicationDialogFx.props.length = 0;
    fetchUniversityApplications.mockReset();
    studentFx.state.value = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    fetchUniversityApplications.mockResolvedValue([]);
    const { container } = wrap(<UniversityApplications />);
    expect(container).toBeTruthy();
  });

  it('detail dialog is rendered closed by default', () => {
    fetchUniversityApplications.mockResolvedValue([]);
    const { getByTestId } = wrap(<UniversityApplications />);
    expect(getByTestId('applicationdetaildialog')).toBeTruthy();
    // last render of the detail dialog should be closed
    expect(detailDialogProps[detailDialogProps.length - 1].open).toBe(false);
  });

  it('opens with university_applications.application_date on the tenant day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    fetchUniversityApplications.mockResolvedValue([]);
    const { getByText, getByTestId } = wrap(<UniversityApplications />);
    fireEvent.click(getByText('New Application'));
    expect(getByTestId('applicationdialog')).toHaveAttribute('data-application-date', '2026-08-22');
  });

  it('View application details button is wired: clicking it opens the detail dialog (R29-02 regression)', async () => {
    fetchUniversityApplications.mockResolvedValue([sampleApp]);
    const { findByLabelText } = wrap(<UniversityApplications />);

    const viewBtn = await findByLabelText('View application details');
    // The button must NOT be a dead control: it has an onClick that opens the dialog.
    fireEvent.click(viewBtn);

    await waitFor(() => {
      expect(detailDialogProps.some((p) => p.open === true)).toBe(true);
    });
  });

  it('passes a failed student directory and its retry action to the application dialog', () => {
    const retry = vi.fn();
    const failure = new Error('offline');
    studentFx.state.value = { data: undefined, isLoading: false, error: failure, refetch: retry };
    fetchUniversityApplications.mockResolvedValue([]);
    const { getByText } = wrap(<UniversityApplications />);

    fireEvent.click(getByText('New Application'));
    const props = applicationDialogFx.props[applicationDialogFx.props.length - 1];
    expect(props.studentsError).toBe(failure);
    expect(props.students).toEqual([]);
    fireEvent.click(getByText('Retry students'));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
