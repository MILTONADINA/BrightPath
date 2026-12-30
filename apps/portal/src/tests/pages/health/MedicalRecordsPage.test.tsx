import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// R25-01: backend returns RAW decrypted Prisma rows from student_medical_records —
// real columns are blood_group / known_allergies / medical_conditions (NOT
// blood_type / allergies / chronic_conditions), and students has first_name/last_name.
const recordsMock = vi.hoisted(() => ({ current: [] as unknown[] }));
vi.mock('@/hooks/useMedicalRecords', () => ({
  useMedicalRecords: () => ({ data: recordsMock.current, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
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

import MedicalRecordsPage from '@/pages/health/MedicalRecordsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MedicalRecordsPage', () => {
  it('shows the "No medical records" empty state and no record table when there are no records', () => {
    recordsMock.current = [];
    const { getByText, queryByTestId } = wrap(<MedicalRecordsPage />);
    expect(getByText('No medical records')).toBeInTheDocument();
    expect(queryByTestId('table')).toBeNull();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  // R25-01: render the REAL Prisma columns. Before the fix the page read
  // blood_type/allergies/chronic_conditions (never emitted) so every cell was
  // "-" and the "With Allergies"/"Chronic Conditions" stat counts were 0.
  it('renders real student_medical_records columns (blood_group / known_allergies / medical_conditions)', () => {
    recordsMock.current = [
      {
        id: 'mr1',
        student_id: 's1',
        blood_group: 'O+',
        known_allergies: 'Penicillin',
        medical_conditions: 'Asthma',
        insurance_provider: 'NHIF',
        created_at: '2026-01-01T00:00:00.000Z',
        students: { first_name: 'Ada', last_name: 'Obi' },
      },
    ];
    const { getByText, queryByText } = wrap(<MedicalRecordsPage />);

    // The cells render the real values, not "-".
    expect(getByText('O+')).toBeTruthy();
    expect(getByText('Penicillin')).toBeTruthy();
    expect(getByText('Asthma')).toBeTruthy();
    expect(getByText('Ada Obi')).toBeTruthy();

    // The "With Allergies" + "Chronic Conditions" stat counts are non-zero (1),
    // proving the filters read the real columns.
    const withAllergies = getByText('With Allergies').closest('[data-testid="card"]')!;
    expect(within(withAllergies as HTMLElement).getByText('1')).toBeTruthy();
    const withConditions = getByText('Chronic Conditions').closest('[data-testid="card"]')!;
    expect(within(withConditions as HTMLElement).getByText('1')).toBeTruthy();

    // Sanity: the old (wrong) header value would have produced a blank cell.
    expect(queryByText('No medical records')).toBeNull();
  });
});
