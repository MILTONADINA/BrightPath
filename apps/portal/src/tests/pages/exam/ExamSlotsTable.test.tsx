import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual };
});

vi.mock('@/lib/api/teacher', () => ({ fetchExamSlots: vi.fn() }));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

import { ExamSlotsTable } from '@/pages/exam/ExamSlotsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockSlot = {
  id: 'slot1',
  exam_date: '2025-03-10',
  start_time: '09:00',
  end_time: '11:00',
  venue: 'Hall A',
  courses: { code: 'MTH101', name: 'Mathematics' },
};

describe('ExamSlotsTable', () => {
  const priorTimezone = process.env.TZ;
  beforeAll(() => { process.env.TZ = 'Atlantic/Cape_Verde'; });
  afterAll(() => {
    if (priorTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = priorTimezone;
  });

  it('renders loading skeletons when isLoading is true', () => {
    const { getAllByTestId } = wrap(
      <ExamSlotsTable examSlots={undefined} isLoading={true} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('renders empty state when no slots', () => {
    const { getByTestId } = wrap(
      <ExamSlotsTable examSlots={[]} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('renders slots table when data is provided', () => {
    const { getByTestId } = wrap(
      <ExamSlotsTable examSlots={[mockSlot as any]} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders a UTC-midnight @db.Date as its authored calendar day west of UTC', () => {
    const slot = {
      ...mockSlot,
      exam_date: '2026-08-21T00:00:00.000Z',
    };

    const { getByText } = wrap(
      <ExamSlotsTable examSlots={[slot as any]} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} />
    );

    // R121-35 — INV-TIME-001: Cape Verde/viewer offsets cannot move @db.Date.
    expect(getByText('Fri, Aug 21, 2026')).toBeTruthy();
  });

  it('treats undefined slots after loading as the empty state, with no table or skeletons', () => {
    const { getByTestId, queryByTestId, queryAllByTestId } = wrap(
      <ExamSlotsTable examSlots={undefined} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByTestId('alert')).toHaveTextContent(/No exams scheduled yet/);
    expect(queryByTestId('table')).toBeNull();
    expect(queryAllByTestId('skeleton')).toHaveLength(0);
  });
});
