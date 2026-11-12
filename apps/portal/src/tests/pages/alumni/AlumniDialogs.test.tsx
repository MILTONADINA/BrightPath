import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const tz = vi.hoisted(() => ({ value: 'Pacific/Kiritimati' }));
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User', organization_id: '11111111-1111-4111-8111-111111111111' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

// BPB-ALUMNI-PROFILE-CONSENT journey anchor: the consent dialog reads only
// through backendApi and only while online.
// Shares the single backendApi mock (`api`) declared above; a second
// vi.mock of the same module would replace the feature-46 editor's mock.
const consentMocks = api;
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tz.value }, isLoading: false }),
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

const useAlumniMock = vi.fn((..._args: unknown[]) => ({
  data: [
    { id: 'al-1', graduation_year: 2018, students: { first_name: 'Ada', last_name: 'Lovelace' } },
    { id: 'al-2', graduation_year: undefined, students: null },
  ],
}));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: (...args: any[]) => useAlumniMock(...args),
  useRecordAlumniDonation: () => ({ mutateAsync: vi.fn(), isPending: false }),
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

// ---- Feature 46 (BPB-ALUMNI-EVENT-MODEL) staff event editor ----

const ORG = '11111111-1111-4111-8111-111111111111';
const EVT = '22222222-2222-4222-8222-222222222222';
const VENUE = '33333333-3333-4333-8333-333333333333';
const LOC = '44444444-4444-4444-8444-444444444444';
const POLICY_VERSION = '55555555-5555-4555-8555-555555555555';
const POLICY = '66666666-6666-4666-8666-666666666666';

function versionRow(patch: Record<string, unknown> = {}) {
  return {
    id: 'ver', event_id: EVT, version: 1, title: 'Class reunion', event_type: 'reunion', description: null,
    local_start: null, local_end: null, timezone: 'Africa/Cairo', timezone_calendar_version: null,
    start_utc: null, end_utc: null, location_ref_id: null, policy_version_id: null, fee_obligation_ref: null,
    provider_session_ref: null, audience_rule_version: 'alumni-audience-v1', state: 'DRAFT', published_at: null,
    ...patch,
  };
}
function eventView(version: Record<string, unknown>, patch: Record<string, unknown> = {}) {
  return { event_id: EVT, organization_id: ORG, state: 'DRAFT', current_version: version.version, published_version: null, version, ...patch };
}
function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), { response: { status, data: { success: false, error: { code, message: code, details } } } });
}
const change = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const bodyOf = (mock: typeof api.post, i: number) => mock.mock.calls[i][1] as Record<string, unknown>;
const keyOf = (mock: typeof api.post, i: number) =>
  (mock.mock.calls[i][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const FORBIDDEN = ['audience', 'meeting_url', 'password', 'paid', 'capacity', 'location', 'event_date', 'timezone', 'provider_session_ref'];

describe('CreateAlumniEventDialog (feature 46 event editor)', () => {
  let server: Record<string, unknown> = eventView(versionRow());
  beforeEach(() => {
    tz.value = 'Africa/Cairo';
    server = eventView(versionRow());
    api.get.mockImplementation(async () => ({ data: server }));
  });
  afterEach(() => {
    tz.value = 'Pacific/Kiritimati';
    vi.clearAllMocks();
  });

  it('graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0700-AC-001 Ambiguous local time or unvalidated location blocks publication', async () => {
    api.post.mockImplementation(async (url: string, body: Record<string, unknown>) => {
      if (url === '/alumni/events') {
        server = eventView(versionRow({ local_start: body.local_start, local_end: body.local_end }));
        return { data: server };
      }
      if (url === `/alumni/events/${EVT}/versions/1/publish`) {
        throw apiError(422, 'ALUMNI.EVENT.PUBLICATION_REFUSED', {
          missing: ['interval_contract', 'location_contract', 'policy_contract'],
          interval_code: 'local_time_dst_gap',
        });
      }
      if (url === '/alumni/event-locations/validate') return { data: { location_ref_id: LOC, kind: 'SCHOOL_VENUE' } };
      if (url === '/alumni/registration-policies') {
        return { data: { policy_version_id: POLICY_VERSION, policy_id: POLICY, version: 1, organization_id: ORG, capacity: 80,
          window_start: '2026-11-01T06:00:00.000Z', window_end: '2026-12-01T15:00:00.000Z', waitlist_enabled: false, hold_minutes: 0 } };
      }
      if (url === `/alumni/events/${EVT}/versions/2/publish`) {
        const version = { ...(server.version as Record<string, unknown>), state: 'PUBLISHED',
          start_utc: '2026-12-12T16:00:00.000Z', end_utc: '2026-12-12T19:00:00.000Z',
          timezone_calendar_version: 'gregory@iana-tzdata-2026a/Africa/Cairo' };
        server = { ...server, state: 'PUBLISHED', published_version: 2, version };
        return { data: server };
      }
      throw new Error(`unexpected POST ${url}`);
    });
    api.patch.mockImplementation(async (_url: string, body: Record<string, unknown>) => {
      server = eventView(versionRow({ version: 2, local_start: body.local_start, local_end: body.local_end,
        location_ref_id: body.location_ref_id, policy_version_id: body.policy_version_id }));
      return { data: server };
    });

    wrap(<CreateAlumniEventDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole('note', { name: 'School time zone' })).toHaveTextContent('Africa/Cairo');
    change(/^Event title/, 'Class reunion');
    change(/^Event type/, 'reunion');
    // 00:30 on 2026-04-24 never happens in Africa/Cairo (clocks jump 00:00 -> 01:00).
    change(/^Start date/, '2026-04-24');
    change(/^Start time/, '00:30');
    change(/^End date/, '2026-04-24');
    change(/^End time/, '02:00');
    expect(screen.getByTestId('interval-problem')).toHaveTextContent('clocks move forward');
    click('Save draft');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(bodyOf(api.post, 0).intent_id).toBe(keyOf(api.post, 0));
    for (const key of FORBIDDEN) expect(bodyOf(api.post, 0)).not.toHaveProperty(key);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish version 1' })).toBeEnabled());
    click('Publish version 1');
    const refused = await screen.findByTestId('editor-refused');
    expect(refused).toHaveTextContent('Time: give a start and an end with a time of day');
    expect(refused).toHaveTextContent('Place: pick a venue or confirm the external place before publishing.');
    expect(refused).toHaveTextContent('clocks move forward');

    change(/^Start date/, '2026-12-12');
    change(/^Start time/, '18:00');
    change(/^End date/, '2026-12-12');
    change(/^End time/, '21:00');
    change(/School venue reference/, VENUE);
    click('Confirm venue');
    await screen.findByTestId('location-confirmed');
    click('New policy');
    change(/^Capacity/, '80');
    change(/^Opens on/, '2026-11-01');
    change(/^Opens at/, '08:00');
    change(/^Closes on/, '2026-12-01');
    change(/^Closes at/, '17:00');
    click('Create policy');
    await screen.findByText(/Version 1: 80 places/);
    click('Save as new version');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch.mock.calls[0][1]).toMatchObject({
      expected_version: 1, local_start: '2026-12-12T18:00', local_end: '2026-12-12T21:00',
      location_ref_id: LOC, policy_version_id: POLICY_VERSION,
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish version 2' })).toBeEnabled());
    click('Publish version 2');
    expect(await screen.findByText('Version 2 is published.')).toBeInTheDocument();
    const publishCall = api.post.mock.calls.find(([u]) => u === `/alumni/events/${EVT}/versions/2/publish`);
    expect(publishCall?.[1]).toEqual({ intent_id: (publishCall?.[2] as { headers: Record<string, string> }).headers['Idempotency-Key'] });
  });

  it('US-46.1 opens the versioned editor with time fields and no free-text location', () => {
    wrap(<CreateAlumniEventDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Create alumni event' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Start time/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^End time/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Location/)).toBeNull();
    expect(screen.getByLabelText('External place (not available)')).toBeDisabled();
  });

  it('US-46.2 offers no audience, all-alumni, meeting URL or password control', () => {
    wrap(<CreateAlumniEventDialog open onOpenChange={vi.fn()} />);
    expect(screen.queryByLabelText(/audience/i)).toBeNull();
    expect(screen.queryByText(/^all alumni$/i)).toBeNull();
    expect(screen.queryByLabelText(/meeting (url|link)/i)).toBeNull();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
    expect(screen.getByTestId('audience-preview')).toHaveTextContent('never chosen here');
  });

  it('US-46.3 takes capacity only through a registration policy and fees only as an obligation reference', () => {
    wrap(<CreateAlumniEventDialog open onOpenChange={vi.fn()} />);
    expect(screen.queryByLabelText(/^Capacity/)).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /paid/i })).toBeNull();
    expect(screen.getByLabelText(/^Fee obligation reference/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New policy' })).toBeEnabled();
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
