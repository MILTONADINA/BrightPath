import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

// BPB-ALUMNI-PROFILE-CONSENT journey anchor: the consent dialog reads only
// through backendApi and only while online.
const consentMocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: consentMocks.get } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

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
import { AlumniConsentRecordDialog } from '@/pages/alumni/consent/AlumniConsentRecordDialog';
import {
  ALUMNI_ID,
  emptyHistory,
  privateGrantStates,
  routeGets,
  staffRecord,
} from './consent/alumni-consent-test-utils';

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

// ---- BPB-ALUMNI-PROFILE-CONSENT D4 journey anchor (FR-011, US-50.3) ----

/**
 * Renders the consent dialog with the directory lifecycle `directory` and a
 * staff record whose profile fields were not released to this read (the
 * server omits them), so the dialog can only show what the server disclosed.
 */
async function openConsentDialog(directory: Record<string, unknown>, history = emptyHistory()) {
  consentMocks.get.mockReset();
  consentMocks.get.mockImplementation(
    routeGets({
      record: { data: staffRecord() },
      grantStates: { data: { ...privateGrantStates(), directory } },
      history: { data: history },
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <AlumniConsentRecordDialog alumniId={ALUMNI_ID} alumniName="Amina Okafor" onClose={vi.fn()} />
    </QueryClientProvider>,
  );
  const dialog = await screen.findByRole('dialog');
  const status = await within(dialog).findByTestId('directory-status');
  await within(dialog).findByTestId('field-OCCUPATION');
  return { dialog, status, view };
}

function expectProfileNotExposed(dialog: HTMLElement) {
  expect(within(dialog).queryByText('Discoverable in the directory')).toBeNull();
  // Every discoverable field reads "Not visible"; nothing is released by the state alone.
  for (const field of ['OCCUPATION', 'EMPLOYER', 'INDUSTRY', 'CITY', 'COUNTRY', 'CONTACT', 'EXTERNAL_LINK', 'BIOGRAPHY', 'ACHIEVEMENTS']) {
    expect(within(within(dialog).getByTestId(`field-${field}`)).getByText('Not visible')).toBeTruthy();
  }
  expect(within(dialog).queryByTestId('biography-text')).toBeNull();
  expect(within(dialog).queryAllByTestId('achievement')).toHaveLength(0);
  expect(within(dialog).queryAllByRole('link')).toHaveLength(0);
  // Staff cannot publish, suspend or correct from this dialog (deny by default).
  expect(within(dialog).queryAllByRole('button', { name: /publish|eligible|suspend|correct|grant|withdraw/i })).toHaveLength(0);
}

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  beforeEach(() => consentMocks.get.mockReset());

  it('journey BP-BLUEPRINT-0691-AC-001 a publish dialog starts private and shows withdrawn and stale states without exposing the profile', async () => {
    // New record: private, not discoverable, every purpose not granted.
    const fresh = await openConsentDialog({ state: 'PRIVATE', version: 0, discoverable: false });
    expect(within(fresh.status).getByTestId('directory-state').textContent).toBe('Private');
    expect(within(fresh.status).getByText('Not discoverable in the directory')).toBeTruthy();
    expect(within(fresh.status).getByText('No directory changes recorded.')).toBeTruthy();
    expect(within(within(fresh.dialog).getByTestId('grant-DIRECTORY')).getByText('Not granted')).toBeTruthy();
    expectProfileNotExposed(fresh.dialog);
    fresh.view.unmount();

    // Withdrawn after publication: versioned, attributable, not discoverable.
    const withdrawnHistory = {
      ...emptyHistory(),
      directory: [
        { version: 1, state: 'PUBLISHED', grant_version: 1, actor_kind: 'SUBJECT', actor_id: 'alum-1', authority: 'SUBJECT_GRANT', effective_at: '2026-02-10T09:00:00Z' },
        { version: 2, state: 'WITHDRAWN', grant_version: 1, actor_kind: 'SUBJECT', actor_id: 'alum-1', authority: 'SUBJECT_GRANT', effective_at: '2026-03-10T09:00:00Z' },
      ],
    };
    // Even a stray `discoverable: true` beside WITHDRAWN must not expose the profile.
    const withdrawn = await openConsentDialog({ state: 'WITHDRAWN', version: 2, discoverable: true }, withdrawnHistory);
    expect(within(withdrawn.status).getByTestId('directory-state').textContent).toBe('Withdrawn');
    expect(within(withdrawn.status).getByText('Not discoverable in the directory')).toBeTruthy();
    const lines = within(within(withdrawn.status).getByRole('list', { name: 'Directory history' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent ?? '');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Version 2: Withdrawn by the alumnus on .*, authority SUBJECT_GRANT$/);
    expect(lines[1]).toMatch(/^Version 1: Published by the alumnus on .*, authority SUBJECT_GRANT$/);
    expect(within(withdrawn.dialog).queryByText(/alum-1/)).toBeNull();
    expectProfileNotExposed(withdrawn.dialog);
    withdrawn.view.unmount();

    // Stale publication: still PUBLISHED, but the directory grant is no longer in effect.
    const stale = await openConsentDialog({ state: 'PUBLISHED', version: 3, discoverable: false });
    expect(within(stale.status).getByTestId('directory-state').textContent).toBe('Published');
    expect(within(stale.status).getByText('Not discoverable: the directory grant is no longer in effect')).toBeTruthy();
    expectProfileNotExposed(stale.dialog);
    stale.view.unmount();
  });
});
