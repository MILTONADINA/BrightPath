import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

// Mutable slot fixture so individual tests can feed a REAL backend row shape
// (nested subjects / staff.profiles / class_sections, string day_of_week).
const slotsData: { current: unknown[] } = { current: [] };

vi.mock('@/hooks/useTimetable', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = (..._args: unknown[]) => ({ data: key === 'useTimetableSlots' ? slotsData.current : [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/hooks/useAcademicData', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => <div data-testid="confirmationdialog" {...props}>{children}</div>
}));

vi.mock('@/components/timetable/SlotDialog', () => ({
  CreateSlotDialog: (props: any) => <div data-testid="CreateSlotDialog">{props.children || 'CreateSlotDialog'}</div>
}));

import { ManageSlotsTab } from '@/components/timetable/ManageSlotsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ManageSlotsTab', () => {
  it('shows the create-your-first-slot empty state when there are no slots', () => {
    slotsData.current = [];
    const { getByText } = wrap(<ManageSlotsTab />);
    expect(getByText(/No timetable slots found\. Start by creating your first slot\./)).toBeTruthy();
  });

  // Regression: the backend timetable_entries row exposes day_of_week as a
  // String day-NAME ('monday'..), the subject at nested subjects.{code,name},
  // and the teacher at nested staff.profiles.full_name — NOT a flat
  // subject_name/teacher_name, an integer day, or a top-level profiles. The old
  // render (Day {number}, slot.courses, slot.profiles) showed "Day monday",
  // "N/A", and "No teacher" against real data. Feed the REAL row and assert the
  // resolved cells.
  it('resolves day name, nested subject, and nested staff.profiles teacher name', () => {
    slotsData.current = [
      {
        id: 'tt1',
        day_of_week: 'monday',
        start_time: '08:00',
        end_time: '08:40',
        room: 'R1',
        class_sections: { id: 'cs1', name: 'Grade 5A' },
        subjects: { id: 'su1', code: 'MATH', name: 'Mathematics' },
        staff: { id: 'st1', profile_id: 'p1', profiles: { id: 'p1', full_name: 'Jane Mwangi', email: 'jane@x.io' } },
      },
    ];
    const { getByText, queryByText } = wrap(<ManageSlotsTab />);
    expect(getByText('Monday')).toBeTruthy();        // not "Day monday"
    expect(getByText('Grade 5A')).toBeTruthy();
    expect(getByText('MATH - Mathematics')).toBeTruthy(); // nested subjects, not courses
    expect(getByText('Jane Mwangi')).toBeTruthy();   // staff.profiles.full_name
    expect(queryByText('No teacher')).toBeNull();
    expect(queryByText('Day monday')).toBeNull();
  });
});
