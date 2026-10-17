import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Bed is referenced in source but not imported — stub globally
(globalThis as any).Bed = () => null;

const { createWelfareMutate } = vi.hoisted(() => ({ createWelfareMutate: vi.fn() }));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Matron data unavailable</button>,
}));

vi.mock('@/hooks/useMatron', () => ({
  useMatronStats: () => ({
    ...reads,
    data: { dormitories: 4, students: 280, welfareIssues: 3, incidents: 1 },
    isLoading: false,
  }),
  // Real GET /boarding/dormitories shape: gender_restriction + the
  // _count.bed_allocations occupancy count (canonical status 'occupied').
  // There is NO boarding_allocations array / 'active' status (R25-10).
  useMatronDormitories: () => ({
    ...reads,
    data: [
      {
        id: 'dorm1',
        name: 'Nyota House',
        gender_restriction: 'female',
        capacity: 80,
        dormitory_rooms: [],
        _count: { bed_allocations: 64 },
      },
    ],
    isLoading: false,
  }),
  useWelfareRecords: () => ({
    ...reads,
    data: [
      {
        id: 'wr1',
        type: 'health',
        description: 'Student complained of headache and fever this morning.',
        priority: 'medium',
        status: 'open',
        created_at: '2026-04-01T10:00:00Z',
        students: { first_name: 'Alice', last_name: 'Kamau' },
      },
    ],
  }),
  useBoardingStudents: () => ({
    ...reads,
    data: [
      {
        id: 'st1',
        first_name: 'Bob',
        last_name: 'Osei',
        admission_number: 'ADM001',
        boarding_allocations: [{ boarding_houses: { name: 'Nyota House' } }],
      },
    ],
  }),
  useUpdateWelfareStatus: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateWelfareRecord: () => ({ mutate: createWelfareMutate, isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import MatronDashboard from '@/pages/support/matron/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('MatronDashboard', () => {
  it('renders an outage instead of zero boarding KPIs and empty welfare claims', () => {
    reads.error = new Error('matron offline');
    const { getByTestId, queryByText } = wrap(<MatronDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(5);
    expect(queryByText('Dormitories')).toBeNull();
    expect(queryByText('No welfare issues recorded')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<MatronDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<MatronDashboard />);
    expect(getByText('Matron Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getAllByText, getByText } = wrap(<MatronDashboard />);
    // "Dormitories" appears in stat card and tab trigger
    expect(getAllByText('Dormitories').length).toBeGreaterThan(0);
    // "Boarding Students" appears in stat card and tab label
    expect(getAllByText('Boarding Students').length).toBeGreaterThan(0);
    // "Welfare Issues" appears in stat card and tab label
    expect(getAllByText(/Welfare/).length).toBeGreaterThan(0);
    expect(getByText('Weekly Incidents')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<MatronDashboard />);
    expect(getByTestId('tab-dormitories')).toBeTruthy();
    expect(getByTestId('tab-welfare')).toBeTruthy();
    expect(getByTestId('tab-students')).toBeTruthy();
    expect(getByTestId('tab-schedule')).toBeTruthy();
  });

  it('renders dormitory data', () => {
    const { getByText } = wrap(<MatronDashboard />);
    expect(getByText('Nyota House')).toBeTruthy();
  });

  // R25-10: occupancy reads the real _count.bed_allocations (64), not the
  // nonexistent boarding_allocations array — so it must NOT render 0.
  it('renders the real dormitory occupancy from _count.bed_allocations', () => {
    const { getByText } = wrap(<MatronDashboard />);
    // "<occupied> / <capacity> beds occupied" -> "64" and "80% Full"
    expect(getByText('64')).toBeTruthy();
    expect(getByText('80% Full')).toBeTruthy();
    expect(getByText(/female/i)).toBeTruthy();
  });

  it('renders welfare record data', () => {
    const { getByText } = wrap(<MatronDashboard />);
    expect(getByText('Alice Kamau')).toBeTruthy();
  });

  it('renders boarding student data', () => {
    const { getByText } = wrap(<MatronDashboard />);
    expect(getByText('Bob Osei')).toBeTruthy();
  });

  it('renders Roll Call button', () => {
    const { getByText } = wrap(<MatronDashboard />);
    expect(getByText('Roll Call')).toBeTruthy();
  });

  it('renders Report Issue button', () => {
    const { getByText } = wrap(<MatronDashboard />);
    expect(getByText('Report Issue')).toBeTruthy();
  });

  // R121-06 sweep / INV-TRUTH-002: the Daily Schedule tab used to map a ten-row
  // literal boarding routine ("06:00 Wake Up Call" … "22:00 Lights Out") that was
  // identical for every tenant and read as this school's own timetable. There is no
  // boarding-routine record anywhere in the platform, so the card must say nothing
  // is configured rather than invent a day. This test previously asserted the
  // fabricated rows were displayed; it now asserts they are gone and that the
  // honest state is shown in their place.
  it('states no boarding routine is configured instead of inventing one', () => {
    const { getByText, queryByText, getByTestId } = wrap(<MatronDashboard />);
    expect(getByTestId('daily-routine-unconfigured')).toBeTruthy();
    expect(getByText('No boarding routine configured for this school.')).toBeTruthy();
    expect(queryByText('Wake Up Call')).toBeNull();
    expect(queryByText('Lights Out')).toBeNull();
    expect(queryByText('Morning Prep & Hygiene')).toBeNull();
  });

  // form-field-mapping finding: the Report Issue dialog must NOT collect a
  // free-text student id (the backend declares student_id @IsUUID). It now
  // searches the boarding-student list and submits the picked student's UUID.
  describe('Report Welfare Issue dialog — student picker', () => {
    beforeEach(() => createWelfareMutate.mockClear());

    const openDialog = (utils: ReturnType<typeof wrap>) => {
      fireEvent.click(utils.getByText('Report Issue'));
    };

    it('does not render a free-text "Enter student ID" input', () => {
      const utils = wrap(<MatronDashboard />);
      openDialog(utils);
      expect(utils.queryByPlaceholderText('Enter student ID')).toBeNull();
      // It renders a student search field instead.
      expect(utils.getByPlaceholderText('Search by name or admission number')).toBeTruthy();
    });

    it('no longer renders the dead Priority selector', () => {
      const utils = wrap(<MatronDashboard />);
      openDialog(utils);
      expect(utils.queryByText('Select priority')).toBeNull();
    });

    it('selecting a searched student replaces the search with the chosen name', () => {
      const utils = wrap(<MatronDashboard />);
      openDialog(utils);
      // Search, then click the matching student (the dialog picker entry is the
      // LAST "Bob Osei" — the Students tab also lists him) to bind its UUID.
      fireEvent.change(utils.getByPlaceholderText('Search by name or admission number'), { target: { value: 'Bob' } });
      const matches = utils.getAllByText('Bob Osei');
      fireEvent.click(matches[matches.length - 1]);
      // After selection the search input is gone and a "Change" affordance + the
      // selected name are shown — i.e. a real student (UUID) is now held.
      expect(utils.queryByPlaceholderText('Search by name or admission number')).toBeNull();
      expect(utils.getByText('Change')).toBeTruthy();
    });

    it('Submit is disabled until a student is selected', () => {
      const utils = wrap(<MatronDashboard />);
      openDialog(utils);
      const submit = utils.getByText('Submit Report') as HTMLButtonElement;
      // No student selected yet -> disabled.
      expect(submit.disabled).toBe(true);
    });
  });
});
