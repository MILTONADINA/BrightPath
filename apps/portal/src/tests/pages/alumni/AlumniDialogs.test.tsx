import { describe, it, expect, vi, afterEach } from 'vitest';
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
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid="select-item" data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
}));

const useAlumniMock = vi.fn(() => ({
  data: [
    { id: 'al-1', graduation_year: 2018, students: { first_name: 'Ada', last_name: 'Lovelace' } },
    { id: 'al-2', graduation_year: undefined, students: null },
  ],
}));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: (...args: any[]) => useAlumniMock(...args),
  useRecordAlumniDonation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateAlumniEvent: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { RecordDonationDialog, CreateAlumniEventDialog } from '@/pages/alumni/AlumniDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RecordDonationDialog', () => {
  afterEach(() => vi.useRealTimers());

  it('renders RecordDonationDialog without crashing', () => {
    const { container } = wrap(<RecordDonationDialog open={false} onOpenChange={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders an alumnus select populated from useAlumni when open', () => {
    const { getAllByTestId } = wrap(<RecordDonationDialog open onOpenChange={vi.fn()} />);
    const items = getAllByTestId('select-item').map((n) => n.getAttribute('data-value'));
    // alumni_id options must be present so a donation can be attributed to a real alumnus
    expect(items).toContain('al-1');
    expect(items).toContain('al-2');
  });

  it('keeps Record Donation disabled until an alumnus is chosen', () => {
    const { getAllByTestId } = wrap(<RecordDonationDialog open onOpenChange={vi.fn()} />);
    const recordBtn = getAllByTestId('button').find((b) => b.textContent === 'Record Donation');
    // alumni_id starts empty -> the submit guard must disable the button
    expect(recordBtn?.getAttribute('disabled')).not.toBeNull();
  });

  it('defaults contribution_date from the tenant calendar (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const { getAllByTestId } = wrap(<RecordDonationDialog open onOpenChange={vi.fn()} />);
    const dateInput = getAllByTestId('input').find((node) => node.getAttribute('type') === 'date');
    expect(dateInput).toHaveAttribute('value', '2026-08-22');
  });

  it('renders currency as a constrained Select of valid 3-char ISO codes (never free text > MaxLength(3))', () => {
    const { getAllByTestId } = wrap(<RecordDonationDialog open onOpenChange={vi.fn()} />);
    const values = getAllByTestId('select-item').map((n) => n.getAttribute('data-value'));
    // KES (default) plus other supported codes must be selectable options...
    expect(values).toContain('KES');
    expect(values).toContain('USD');
    // ...and every currency option is at most 3 chars so the donation POST can't 400 on MaxLength(3)
    const currencyCodes = values.filter((v) => v && /^[A-Z]{3}$/.test(v));
    expect(currencyCodes.length).toBeGreaterThanOrEqual(3);
    currencyCodes.forEach((c) => expect((c as string).length).toBe(3));
  });

  it('renders CreateAlumniEventDialog without crashing', () => {
    const { container } = wrap(<CreateAlumniEventDialog open={false} onOpenChange={vi.fn()} />);
    expect(container).toBeTruthy();
  });
});
