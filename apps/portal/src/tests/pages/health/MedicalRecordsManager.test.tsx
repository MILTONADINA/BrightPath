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

// R25-01: backend findAll returns RAW decrypted Prisma rows — real columns are
// blood_group / known_allergies / medical_conditions / emergency_medical_contact,
// and the students include has first_name/last_name (NO profiles.full_name nesting).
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

import MedicalRecordsManager from '@/pages/health/MedicalRecordsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MedicalRecordsManager', () => {
  it('shows the Medical Records Manager header and a "No medical records" empty state when there are none', () => {
    recordsMock.current = [];
    const { getByTestId, getByText, queryByTestId } = wrap(<MedicalRecordsManager />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Medical Records Manager');
    expect(getByText('No medical records')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  // R25-01: render the REAL Prisma columns. Before the fix the Manager read
  // blood_type/allergies/chronic_conditions + students.profiles.full_name +
  // emergency_contact_name/phone (none of which the backend emits), so the row
  // showed only the student_id and "-" and every stat count was 0.
  it('renders real student_medical_records columns and student name from first_name/last_name', () => {
    recordsMock.current = [
      {
        id: 'mr1',
        student_id: 's1',
        blood_group: 'AB-',
        known_allergies: 'Peanuts',
        medical_conditions: 'Diabetes',
        emergency_medical_contact: 'Jane Doe +254700000000',
        students: { first_name: 'Kofi', last_name: 'Mensah' },
      },
    ];
    const { getByText } = wrap(<MedicalRecordsManager />);

    // Student name comes from first_name/last_name (NOT profiles.full_name).
    expect(getByText('Kofi Mensah')).toBeTruthy();
    // The cells render the real values, not "-".
    expect(getByText('AB-')).toBeTruthy();
    expect(getByText('Peanuts')).toBeTruthy();
    expect(getByText('Diabetes')).toBeTruthy();
    expect(getByText('Jane Doe +254700000000')).toBeTruthy();

    // Stat counts read the real columns → non-zero.
    const withAllergies = getByText('With Allergies').closest('[data-testid="card"]')!;
    expect(within(withAllergies as HTMLElement).getByText('1')).toBeTruthy();
    const withConditions = getByText('Chronic Conditions').closest('[data-testid="card"]')!;
    expect(within(withConditions as HTMLElement).getByText('1')).toBeTruthy();
    // "Complete Records" counts emergency_medical_contact, not emergency_contact_phone.
    const complete = getByText('Complete Records').closest('[data-testid="card"]')!;
    expect(within(complete as HTMLElement).getByText('1')).toBeTruthy();
  });
});
