import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createSessionMutate = vi.hoisted(() => vi.fn());

let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [mockSearchParams, mockSetSearchParams], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useCounseling', () => ({
  useCounselingSessions: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useCreateSession: () => ({ data: [], isLoading: false, error: null, mutate: createSessionMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useUpdateSessionStatus: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [{ id: 'student-1', first_name: 'Amina', last_name: 'Otieno' }], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => <div data-testid="dialog" data-open={open ? 'true' : 'false'}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import CounselingSessions from '@/pages/counselor/CounselingSessions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CounselingSessions', () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    mockSetSearchParams.mockClear();
    createSessionMutate.mockClear();
  });

  it('shows the empty-sessions row and offers the loaded students in the schedule form', () => {
    const { getByText, getByRole } = wrap(<CounselingSessions />);
    expect(getByText('No sessions found.')).toBeTruthy();
    expect(getByRole('option', { name: 'Amina Otieno' })).toHaveValue('student-1');
    expect(createSessionMutate).not.toHaveBeenCalled();
  });

  // R6-16: ?action=checkin (Counselor dashboard "Student Check-in") opens the
  // new-session dialog on mount and strips the param.
  it('opens the new-session dialog when ?action=checkin is present', () => {
    mockSearchParams = new URLSearchParams('action=checkin');
    const { getByTestId } = wrap(<CounselingSessions />);
    expect(getByTestId('dialog').getAttribute('data-open')).toBe('true');
    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  it('keeps the new-session dialog closed without a deep-link param', () => {
    const { getByTestId } = wrap(<CounselingSessions />);
    expect(getByTestId('dialog').getAttribute('data-open')).toBe('false');
    expect(mockSetSearchParams).not.toHaveBeenCalled();
  });

  it('sends the selected calendar day and wall-clock time without viewer-zone conversion', () => {
    const { container, getByRole } = wrap(<CounselingSessions />);

    fireEvent.change(container.querySelector('select')!, { target: { value: 'student-1' } });
    fireEvent.change(container.querySelector('input[type="date"]')!, { target: { value: '2026-08-21' } });
    fireEvent.change(container.querySelector('input[type="time"]')!, { target: { value: '09:30' } });
    fireEvent.click(getByRole('button', { name: 'Schedule' }));

    // INV-TIME-001/003: @db.Date + @db.Time must stay separate. The former
    // ISO-instant write changed the persisted day when the viewer zone differed.
    expect(createSessionMutate).toHaveBeenCalledWith(expect.objectContaining({
      student_id: 'student-1',
      session_date: '2026-08-21',
      session_time: '09:30',
    }));
    expect(createSessionMutate.mock.calls[0]?.[0]).not.toHaveProperty('date');
  });
});
