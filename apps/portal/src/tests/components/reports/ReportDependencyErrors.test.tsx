import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';

const { queryStates, academicHooks, generateBulkReportCards } = vi.hoisted(() => {
  const state = () => ({
    data: undefined as unknown,
    isLoading: false,
    isSuccess: true,
    error: null as Error | null,
    refetch: vi.fn(),
  });
  return {
    queryStates: {
      'academic-years': state(),
      'financial-report-terms': state(),
      'financial-report': state(),
      'class-sections': state(),
      'attendance-report': state(),
      'class-performance': state(),
    },
    academicHooks: { classes: state(), terms: state() },
    generateBulkReportCards: vi.fn(),
  };
});

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQuery: (options: { queryKey: [keyof typeof queryStates] }) => queryStates[options.queryKey[0]],
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-1', tenant_id: 'tenant-1', school_id: 'school-1' } }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => academicHooks.classes,
  useTerms: () => academicHooks.terms,
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Africa/Nairobi' },
    isLoading: false,
  }),
}));

vi.mock('@/hooks/usePDFGeneration', () => ({
  usePDFGeneration: () => ({ generateBulkReportCards }),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/lib/api/financial', () => ({
  fetchAcademicYears: vi.fn(),
  fetchFinancialReportTerms: vi.fn(),
  fetchFinancialReportByTerm: vi.fn(),
}));
vi.mock('@/lib/excel-utils', () => ({ exportToExcel: vi.fn() }));
vi.mock('@/lib/utils', () => ({ formatCurrency: (amount: number, currency: string) => `${currency} ${amount}` }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/components/ui/FeatureGate', () => ({ FeatureGate: ({ children }: any) => <>{children}</> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant: _variant, size: _size, sx: _sx, ...props }: any) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/ui/label', () => ({ Label: (props: any) => <label {...props} /> }));
vi.mock('@/components/ui/input', () => ({ Input: ({ sx: _sx, ...props }: any) => <input {...props} /> }));
vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ onCheckedChange, ...props }: any) => (
    <input type="checkbox" onChange={(event) => onCheckedChange?.(event.target.checked)} {...props} />
  ),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange, disabled }: any) => (
    <select value={value} disabled={disabled} onChange={(event) => onValueChange?.(event.target.value)}>
      <option value="">Select…</option>{children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

import { FinancialReportCard } from '@/components/reports/FinancialReportCard';
import { AttendanceReportCard } from '@/components/reports/AttendanceReportCard';
import { ClassReportCard } from '@/components/reports/ClassReportCard';
import { BulkReportGenerator } from '@/components/reports/BulkReportGenerator';

type QueryState = (typeof queryStates)[keyof typeof queryStates];

function succeed(state: QueryState, data: unknown) {
  state.data = data;
  state.isLoading = false;
  state.isSuccess = true;
  state.error = null;
  state.refetch.mockReset();
}

function fail(state: QueryState, message: string) {
  state.data = undefined;
  state.isLoading = false;
  state.isSuccess = false;
  state.error = new Error(message);
}

function choose(select: HTMLElement, value: string) {
  fireEvent.change(select, { target: { value } });
}

function chooseAttendanceInputs(view: ReturnType<typeof render>) {
  choose(view.getAllByRole('combobox')[0], 'class-tagged');
  fireEvent.change(view.getByLabelText('Start Date'), { target: { value: '2026-08-01' } });
  fireEvent.change(view.getByLabelText('End Date'), { target: { value: '2026-08-14' } });
}

describe('reachable report dependency states', () => {
  beforeEach(() => {
    succeed(queryStates['academic-years'], [{ id: 'term-tagged', name: 'Term Tagged' }]);
    succeed(queryStates['financial-report-terms'], [
      { id: 'term-tagged', name: 'Term Tagged' },
    ]);
    succeed(queryStates['financial-report'], null);
    succeed(queryStates['class-sections'], [{ id: 'class-tagged', name: 'Class Tagged' }]);
    succeed(queryStates['attendance-report'], null);
    succeed(queryStates['class-performance'], null);
    succeed(academicHooks.classes, [{ id: 'class-tagged', name: 'Class Tagged' }]);
    succeed(academicHooks.terms, [{ id: 'term-tagged', name: 'Term Tagged' }]);
    generateBulkReportCards.mockReset();
  });

  it('shows and retries the Financial tab term dependency outage', () => {
    fail(queryStates['financial-report-terms'], 'term dependency outage');
    const view = render(<FinancialReportCard />);

    expect(view.getByRole('alert').textContent).toContain('Academic terms unavailable');
    expect(view.queryByText('No academic terms are available for financial reports.')).toBeNull();
    expect(view.getAllByRole('combobox')[0]).toBeDisabled();
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(queryStates['financial-report-terms'].refetch).toHaveBeenCalledTimes(1);
  });

  it('shows and retries the Financial tab report outage and blocks export', () => {
    fail(queryStates['financial-report'], 'financial report outage');
    const view = render(<FinancialReportCard />);
    choose(view.getAllByRole('combobox')[0], 'term-tagged');

    expect(view.getByRole('alert').textContent).toContain('Financial report unavailable');
    expect(view.getByRole('button', { name: 'Export Report' })).toBeDisabled();
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(queryStates['financial-report'].refetch).toHaveBeenCalledTimes(1);
  });

  it('shows and retries the Attendance tab class-selector outage', () => {
    fail(queryStates['class-sections'], 'class outage');
    const view = render(<AttendanceReportCard />);

    expect(view.getByRole('alert').textContent).toContain('Class sections unavailable');
    expect(view.getByRole('combobox')).toBeDisabled();
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(queryStates['class-sections'].refetch).toHaveBeenCalledTimes(1);
  });

  it('shows and retries the Attendance tab data outage and blocks export', () => {
    fail(queryStates['attendance-report'], 'attendance outage');
    const view = render(<AttendanceReportCard />);
    chooseAttendanceInputs(view);

    expect(view.getByRole('alert').textContent).toContain('Attendance report unavailable');
    expect(view.getByRole('button', { name: 'Export Report' })).toBeDisabled();
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(queryStates['attendance-report'].refetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['class selector', 'class-sections', 'Class sections unavailable'],
    ['academic year selector', 'academic-years', 'Academic years unavailable'],
  ] as const)('shows and retries the Class tab %s outage', (_label, key, title) => {
    fail(queryStates[key], `${key} outage`);
    const view = render(<ClassReportCard />);

    expect(view.getByRole('alert').textContent).toContain(title);
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(queryStates[key].refetch).toHaveBeenCalledTimes(1);
  });

  it('shows and retries the Class tab performance outage and blocks export', () => {
    fail(queryStates['class-performance'], 'performance outage');
    const view = render(<ClassReportCard />);
    const selects = view.getAllByRole('combobox');
    choose(selects[0], 'class-tagged');
    choose(selects[1], 'term-tagged');

    expect(view.getByRole('alert').textContent).toContain('Class performance unavailable');
    expect(view.getByRole('button', { name: 'Export Report' })).toBeDisabled();
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(queryStates['class-performance'].refetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['class selector', 'classes', 'Class sections unavailable'],
    ['term selector', 'terms', 'Terms unavailable'],
  ] as const)('shows and retries the Bulk tab %s outage', (_label, key, title) => {
    fail(academicHooks[key], `${key} outage`);
    const view = render(<BulkReportGenerator />);

    expect(view.getByRole('alert').textContent).toContain(title);
    expect(view.getByRole('button', { name: /Generate All Report Cards/ })).toBeDisabled();
    fireEvent.click(view.getByRole('button', { name: 'Retry' }));
    expect(academicHooks[key].refetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Financial', () => render(<FinancialReportCard />), queryStates['financial-report-terms'], 'No academic terms are available for financial reports.'],
    ['Attendance', () => render(<AttendanceReportCard />), queryStates['class-sections'], 'No class sections are available for attendance reports.'],
    ['Class', () => render(<ClassReportCard />), queryStates['class-sections'], 'No class sections are available for class reports.'],
    ['Bulk', () => render(<BulkReportGenerator />), academicHooks.classes, 'No class sections are available for bulk reports.'],
  ] as const)('preserves the %s tab verified-empty selector state', (_label, mount, state, message) => {
    succeed(state, []);
    const view = mount();

    expect(view.queryByRole('alert')).toBeNull();
    expect(view.getByRole('status').textContent).toContain(message);
  });

  it('preserves successful report data and enabled actions in every tab', () => {
    succeed(queryStates['financial-report'], {
      currency: 'KES', totalExpected: '9001.00', totalCollected: '7000.00',
      totalOutstanding: '2001.00', collectionRate: '77', currencyTotals: [],
      paidCount: 0, pendingCount: 1, overdueCount: 0, invoices: [], mixedCurrency: false,
      meta: {
        total: 0, limit: 100, hasMore: false, nextCursor: null,
        generation: 'report-generation', complete: true,
      },
    });
    const financial = render(<FinancialReportCard />);
    expect(financial.getByRole('option', { name: 'Term Tagged' })).toBeTruthy();
    choose(financial.getAllByRole('combobox')[0], 'term-tagged');
    expect(financial.getByText('KES 9001.00')).toBeTruthy();
    expect(financial.getByRole('button', { name: 'Export Report' })).not.toBeDisabled();
    financial.unmount();

    succeed(queryStates['attendance-report'], {
      attendanceRate: 88, presentCount: 44, absentCount: 6, lateCount: 2, studentStats: [],
    });
    const attendance = render(<AttendanceReportCard />);
    chooseAttendanceInputs(attendance);
    expect(attendance.getByText('88%')).toBeTruthy();
    expect(attendance.getByRole('button', { name: 'Export Report' })).not.toBeDisabled();
    attendance.unmount();

    succeed(queryStates['class-performance'], {
      avgScore: 73, totalStudents: 31, passRate: 81, lowestScore: 42, highestScore: 98, grades: [],
    });
    const classReport = render(<ClassReportCard />);
    const classSelects = classReport.getAllByRole('combobox');
    choose(classSelects[0], 'class-tagged');
    choose(classSelects[1], 'term-tagged');
    expect(classReport.getByText('73%')).toBeTruthy();
    expect(classReport.getByRole('button', { name: 'Export Report' })).not.toBeDisabled();
    classReport.unmount();

    const bulk = render(<BulkReportGenerator />);
    const bulkSelects = bulk.getAllByRole('combobox');
    choose(bulkSelects[0], 'class-tagged');
    choose(bulkSelects[1], 'term-tagged');
    expect(bulk.getByRole('button', { name: /Generate All Report Cards/ })).not.toBeDisabled();
  });

  it('passes the visible bulk section selections into generation', async () => {
    generateBulkReportCards.mockResolvedValue(undefined);
    const view = render(<BulkReportGenerator />);
    const selects = view.getAllByRole('combobox');
    choose(selects[0], 'class-tagged');
    choose(selects[1], 'term-tagged');
    fireEvent.click(view.getByLabelText('Grades and Performance'));
    fireEvent.click(view.getByLabelText('Teacher Comments'));
    fireEvent.click(view.getByRole('button', { name: /Generate All Report Cards/ }));

    await waitFor(() => {
      expect(generateBulkReportCards).toHaveBeenCalledWith(
        'class-tagged',
        'term-tagged',
        { grades: false, attendance: true, comments: false }
      );
    });
  });
});
