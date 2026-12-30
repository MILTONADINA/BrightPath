import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => ({ data: [{ id: 'c1', first_name: 'Ama', last_name: 'K', status: 'active' }], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/institution', () => ({
  fetchToiletTrainingLogs: vi.fn(),
  recordToiletTrainingLog: vi.fn()
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

// Functional Select mock: a native <select> so tests can drive selectedChild.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="select" value={value || ''} onChange={(e) => onValueChange?.(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import ToiletTraining from '@/pages/preprimary/ToiletTraining';
import { fetchToiletTrainingLogs } from '@/lib/api/institution';

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ToiletTraining', () => {
  it('INV-TRUTH-001: distinguishes a log outage from zero attempts and accidents', async () => {
    (fetchToiletTrainingLogs as unknown as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('offline'));
    const { findByTestId, getByTestId, queryByText } = wrap(<ToiletTraining />);
    fireEvent.change(getByTestId('select'), { target: { value: 'c1' } });
    expect(await findByTestId('read-error')).toBeTruthy();
    expect(queryByText('No toilet training logs for this date')).toBeNull();
  });

  it('lists the enrolled children to pick from and fetches no logs until a child is chosen', () => {
    vi.mocked(fetchToiletTrainingLogs).mockClear();
    const { getByRole } = wrap(<ToiletTraining />);
    expect(getByRole('heading', { level: 1, name: /Toilet Training Tracker/ })).toBeInTheDocument();
    expect(getByRole('option', { name: 'Ama K' })).toHaveValue('c1');
    expect(fetchToiletTrainingLogs).not.toHaveBeenCalled();
    expect(screen.queryByText('No toilet training logs for this date')).toBeNull();
  });

  it('renders logs and stats from the mapped event_type/initiated_by shape', async () => {
    // Shape the (now-fixed) fetch helper returns after mapping the raw row.
    (fetchToiletTrainingLogs as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 'l1', tenant_id: 't1', student_id: 'c1', log_date: '2026-07-10', log_time: '09:00', event_type: 'success', initiated_by: 'child', recorded_by: 's1', created_at: '2026-07-10T09:00:00Z' },
      { id: 'l2', tenant_id: 't1', student_id: 'c1', log_date: '2026-07-10', log_time: '10:00', event_type: 'accident', initiated_by: 'caregiver', recorded_by: 's1', created_at: '2026-07-10T10:00:00Z' },
      { id: 'l3', tenant_id: 't1', student_id: 'c1', log_date: '2026-07-10', log_time: '11:00', event_type: 'potty_attempt', initiated_by: 'caregiver', recorded_by: 's1', created_at: '2026-07-10T11:00:00Z' },
    ]);

    wrap(<ToiletTraining />);
    fireEvent.change(screen.getByTestId('select'), { target: { value: 'c1' } });

    // Event-type badge label must render (underscore replaced) without throwing.
    await waitFor(() => expect(screen.getByText('potty attempt')).toBeInTheDocument());
    expect(screen.getByText('success')).toBeInTheDocument();
    expect(screen.getByText('accident')).toBeInTheDocument();

    // initiated_by drives the caregiver/child badge (also present as button labels).
    expect(screen.getAllByText(/Child initiated/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Caregiver prompted/).length).toBeGreaterThan(0);
  });

  it('formats a raw @db.Time ISO log_time to wall-clock HH:mm', async () => {
    // Prisma serializes @db.Time as a full ISO datetime; the UI must show HH:mm.
    (fetchToiletTrainingLogs as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 'l1', tenant_id: 't1', student_id: 'c1', log_date: '2026-07-10', log_time: '1970-01-01T14:30:00.000Z', event_type: 'success', initiated_by: 'child', recorded_by: 's1', created_at: '2026-07-10T14:30:00Z' },
    ]);

    wrap(<ToiletTraining />);
    fireEvent.change(screen.getByTestId('select'), { target: { value: 'c1' } });

    await waitFor(() => expect(screen.getByText('14:30')).toBeInTheDocument());
    // The raw ISO string must never leak into the rendered output.
    expect(screen.queryByText('1970-01-01T14:30:00.000Z')).not.toBeInTheDocument();
  });
});
