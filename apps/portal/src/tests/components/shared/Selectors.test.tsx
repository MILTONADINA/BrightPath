import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/queries/useStaff', () => ({
  // Real backend staff row shape: `profiles` is a SIBLING of `users`
  // (Prisma include `{ users: true, profiles: true }`), NOT users.profiles.
  useAllStaff: () => ({
    data: [
      { id: 's1', staff_number: 'EMP-001', users: { email: 'grace@school.test' }, profiles: { full_name: 'Grace Mwangi' } },
      // No profiles → falls back to staff_number (the component's fallback).
      { id: 's2', staff_number: 'EMP-002', users: { email: 'noprofile@school.test' } },
    ],
    isLoading: false,
  }),
  useCreateStaff: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateStaff: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDepartments: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn().mockResolvedValue({ data: {} }), put: vi.fn().mockResolvedValue({ data: {} }) },
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
}));

vi.mock('@/components/shared/GradeLevelSelector', () => ({
  GradeLevelSelector: () => <div data-testid="grade-level-selector" />,
}));

import {
  StaffSelector,
  SubjectSelector,
  ClassSelector,
  HouseSelector,
  AcademicYearSelector,
  TermSelector,
  GradeLevelSelector,
} from '@/components/shared/Selectors';
import { backendApi } from '@/lib/backend-api';

// Each test gets its own QueryClient to avoid cross-test state
const makeWrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (ui: React.ReactElement) =>
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    );
};

describe('Selectors', () => {
  it('StaffSelector renders with a select trigger', () => {
    const wrap = makeWrap();
    const { container } = wrap(<StaffSelector onValueChange={vi.fn()} />);
    expect(container).toBeTruthy();
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('StaffSelector renders with custom placeholder when not loading', () => {
    const wrap = makeWrap();
    wrap(<StaffSelector onValueChange={vi.fn()} placeholder="Choose teacher" />);
    // useStaff mock returns isLoading: false so placeholder should show
    expect(screen.getByTestId('select-trigger')).toBeTruthy();
  });

  it('StaffSelector with teachingOnly=true renders', () => {
    const wrap = makeWrap();
    const { container } = wrap(<StaffSelector onValueChange={vi.fn()} teachingOnly={true} />);
    expect(container).toBeTruthy();
  });

  it('StaffSelector disabled state renders', () => {
    const wrap = makeWrap();
    const { container } = wrap(<StaffSelector onValueChange={vi.fn()} disabled={true} />);
    expect(container).toBeTruthy();
  });

  it('StaffSelector resolves option name from staff.profiles.full_name (sibling of users)', () => {
    // Regression: the option read staff.users.profiles.full_name (wrong nesting)
    // which is always undefined. The real backend row nests profiles as a SIBLING
    // of users, so the resolved name must render in the option.
    const wrap = makeWrap();
    wrap(<StaffSelector onValueChange={vi.fn()} />);
    expect(screen.getByText('Grace Mwangi')).toBeInTheDocument();
    // Staff with no profiles falls back to staff_number, never to undefined.
    expect(screen.getByText('EMP-002')).toBeInTheDocument();
  });

  it('SubjectSelector renders a select', () => {
    const wrap = makeWrap();
    wrap(<SubjectSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('SubjectSelector with gradeLevelId filter renders', () => {
    const wrap = makeWrap();
    const { container } = wrap(<SubjectSelector onValueChange={vi.fn()} gradeLevelId="gl1" />);
    expect(container).toBeTruthy();
  });

  it('ClassSelector renders a select', () => {
    const wrap = makeWrap();
    wrap(<ClassSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('ClassSelector sends only the academic-year filter accepted by the backend', async () => {
    vi.mocked(backendApi.get).mockClear();
    const wrap = makeWrap();
    const { container } = wrap(<ClassSelector onValueChange={vi.fn()} academicYearId="ay1" />);
    expect(container).toBeTruthy();
    await waitFor(() =>
      expect(backendApi.get).toHaveBeenCalledWith(
        '/classes?academic_year_id=ay1',
      ),
    );
  });

  it('HouseSelector renders a select', () => {
    const wrap = makeWrap();
    wrap(<HouseSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('AcademicYearSelector renders a select', () => {
    const wrap = makeWrap();
    wrap(<AcademicYearSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('AcademicYearSelector with currentOnly renders', () => {
    const wrap = makeWrap();
    const { container } = wrap(<AcademicYearSelector onValueChange={vi.fn()} currentOnly={true} />);
    expect(container).toBeTruthy();
  });

  it('TermSelector renders a select', () => {
    const wrap = makeWrap();
    wrap(<TermSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('TermSelector with academicYearId renders', () => {
    const wrap = makeWrap();
    const { container } = wrap(<TermSelector onValueChange={vi.fn()} academicYearId="ay1" />);
    expect(container).toBeTruthy();
  });

  it('GradeLevelSelector re-export renders', () => {
    const wrap = makeWrap();
    wrap(<GradeLevelSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('grade-level-selector')).toBeTruthy();
  });
});
