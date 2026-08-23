import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const prefectState = vi.hoisted(() => ({ error: null as Error | null }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({
    data: [{ id: 'ay1', name: '2024/2025', is_current: true }],
    error: null, refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/primary/usePrefects', () => ({
  usePrefects: () => ({
    data: [
      {
        id: 'p1',
        position: 'Head Boy',
        students: { first_name: 'John', last_name: 'Kamau' },
      },
    ],
    isLoading: false,
    error: prefectState.error,
    refetch: vi.fn(),
  }),
}));

vi.mock('date-fns', () => ({ format: vi.fn(() => '2024-01-01') }));

// The appoint form lives in an extracted dialog (PrefectAppointDialog); the page
// test only needs to confirm the page renders it with the right props. The
// dialog itself is covered by PrefectAppointDialog.test.tsx.
vi.mock('@/pages/primary/PrefectAppointDialog', () => ({
  PrefectAppointDialog: ({ open, positions, academicYearId }: any) => (
    <div data-testid="appoint-dialog" data-open={String(open)} data-year={academicYearId ?? ''}>
      {(positions ?? []).map((p: any) => <span key={p.title}>{p.title}</span>)}
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, ...props }: any) => open ? <div data-testid="dialog" {...props}>{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

// Globals used directly in source without explicit import
(globalThis as any).Crown = () => null;

import PrefectSystem from '@/pages/primary/PrefectSystem';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrefectSystem', () => {
  it('INV-TRUTH-001: distinguishes a prefect outage from zero leaders', () => {
    prefectState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<PrefectSystem />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('Total Prefects')).toBeNull();
    prefectState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PrefectSystem />);
    expect(container).toBeTruthy();
  });

  it('renders Prefect System heading', () => {
    const { getByText } = wrap(<PrefectSystem />);
    expect(getByText('Prefect System')).toBeTruthy();
  });

  it('labels the unavailable workflow and disables prefect appointments', () => {
    const { getByRole, getByText } = wrap(<PrefectSystem />);
    expect(getByText(/Prefect appointments are not yet available/i)).toBeTruthy();
    expect(getByRole('button', { name: /Appoint Prefect/i })).toBeDisabled();
  });

  it('renders stat cards', () => {
    const { getByText } = wrap(<PrefectSystem />);
    expect(getByText('Total Prefects')).toBeTruthy();
    expect(getByText('Head Prefects')).toBeTruthy();
    expect(getByText('Class Prefects')).toBeTruthy();
  });

  it('renders Leadership Board', () => {
    const { getByText } = wrap(<PrefectSystem />);
    expect(getByText('School Leadership Board')).toBeTruthy();
  });

  it('renders prefect from hook data', () => {
    const { getAllByText } = wrap(<PrefectSystem />);
    expect(getAllByText('John Kamau').length).toBeGreaterThan(0);
  });

  it('renders All Prefects section', () => {
    const { getByText } = wrap(<PrefectSystem />);
    expect(getByText('All Prefects')).toBeTruthy();
  });

  it('renders search input', () => {
    const { getByTestId } = wrap(<PrefectSystem />);
    expect(getByTestId('input')).toBeTruthy();
  });

  it('renders the extracted appoint dialog wired with the current academic year', () => {
    const { getByTestId } = wrap(<PrefectSystem />);
    const dialog = getByTestId('appoint-dialog');
    expect(dialog).toBeTruthy();
    // academicYearId is forwarded from the current academic year (ay1)
    expect(dialog.getAttribute('data-year')).toBe('ay1');
  });

  it('no longer hardcodes the mock student names in the page body', () => {
    const { queryByText } = wrap(<PrefectSystem />);
    // "John Kamau" still appears once (from the mocked usePrefects roster row),
    // but "Jane Wanjiku" was ONLY ever a hardcoded mock dropdown item — it must be gone.
    expect(queryByText('Jane Wanjiku')).toBeNull();
  });
});
