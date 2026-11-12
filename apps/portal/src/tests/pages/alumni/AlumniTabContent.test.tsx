import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

// BPB-ALUMNI-PROFILE-CONSENT journey anchors: the consent dialog reads only
// through backendApi, scoped by the signed-in tenant, and only while online.
const consentMocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: consentMocks.get } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, profile: { tenant_id: 'tenant-1' }, hasRole: () => false }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual, format: () => 'Jan 01, 2026' };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <span /> }));

// Feature 46 entry point: only the transport is mocked.
const alumniTransport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: alumniTransport }));

import {
  AlumniDirectory,
  DonationsTable,
  AlumniEvents,
  CareerNetworkList,
} from '@/pages/alumni/AlumniTabContent';
import type { AlumnusRecord, DonationRecord, EventRecord } from '@/pages/alumni/AlumniTabContent';
import { ALUMNI_ID, routeGets, staffRecord } from './consent/alumni-consent-test-utils';
import { ContributionInstants } from '@/pages/alumni/contributions/ContributionInstants';
import type { ContributionInstants as ContributionInstantMap } from '@/lib/api/alumni-contributions';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

// Shaped like a row that has been through lib/api/alumni-mapper: occupation /
// company / location / degree are DERIVED (they are not columns), and the only
// real consent flag is is_contactable. No is_willing_to_mentor / bio — those
// columns do not exist.
const sampleAlumnus: AlumnusRecord = {
  id: 'a1',
  full_name: 'John Doe',
  graduation_year: 2020,
  degree_earned: 'BSc Engineering',
  current_occupation: 'Engineer',
  current_company: 'Acme',
  current_location: 'Nairobi, KE',
  is_contactable: true,
  linkedin_url: 'https://linkedin.com/in/test',
  students: { first_name: 'John', last_name: 'Doe' },
};

const sampleDonation: DonationRecord = {
  id: 'd1',
  is_anonymous: false,
  donation_type: 'monetary',
  purpose: 'Scholarship',
  currency: 'KES',
  amount: '5000.00',
  donation_date: '2026-01-01',
  alumni: { students: { first_name: 'John', last_name: 'Doe' } },
};

const sampleEvent: EventRecord = {
  id: 'e1',
  title: 'Reunion 2026',
  description: 'Annual alumni reunion',
  event_date: '2026-06-01',
  location: 'Nairobi',
};

describe('AlumniDirectory', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing with empty list', () => {
    render(<AlumniDirectory alumni={[]} />, { wrapper: Wrapper });
    expect(document.body).toBeTruthy();
  });

  it('renders the derived occupation, company, location and degree in the card body', () => {
    // Regression: these four came from columns that do not exist, so every
    // guard short-circuited and each card was a name plus "Class of YYYY" with
    // a completely empty body.
    render(<AlumniDirectory alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.getByText(/John Doe/)).toBeTruthy();
    expect(screen.getByText(/Engineer$/)).toBeTruthy();
    expect(screen.getByText(/Acme/)).toBeTruthy();
    expect(screen.getByText(/Nairobi, KE/)).toBeTruthy();
    expect(screen.getByText(/BSc Engineering/)).toBeTruthy();
  });

  it('renders class year', () => {
    render(<AlumniDirectory alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.getByText(/Class of 2020/)).toBeTruthy();
  });

  it('badges an opt-out, and does NOT badge the default-true contactable case', () => {
    // is_contactable is NOT NULL DEFAULT true, so badging the true case (as the
    // old "Available for Mentorship" badge would have, had that column existed)
    // would label every alumnus. Only the opt-out is actionable.
    render(<AlumniDirectory alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.queryByText('Opted out of contact')).toBeNull();
    expect(screen.queryByText('Available for Mentorship')).toBeNull();
  });

  it('warns when an alumnus opted out of contact', () => {
    render(
      <AlumniDirectory alumni={[{ ...sampleAlumnus, is_contactable: false }]} />,
      { wrapper: Wrapper },
    );
    expect(screen.getByText('Opted out of contact')).toBeTruthy();
  });
});

describe('DonationsTable', () => {
  it('renders without crashing with empty list', () => {
    render(<DonationsTable donations={[]} />, { wrapper: Wrapper });
    expect(document.body).toBeTruthy();
  });

  it('renders donation records', () => {
    render(<DonationsTable donations={[sampleDonation]} />, { wrapper: Wrapper });
    expect(screen.getByText('Scholarship')).toBeTruthy();
    expect(screen.getByText(/5,000/)).toBeTruthy();
  });

  it('renders anonymous donor label', () => {
    const anonDonation = { ...sampleDonation, id: 'd2', is_anonymous: true };
    render(<DonationsTable donations={[anonDonation]} />, { wrapper: Wrapper });
    expect(screen.getByText('Anonymous')).toBeTruthy();
  });
});

describe('AlumniEvents', () => {
  it('renders without crashing with empty list', () => {
    render(<AlumniEvents events={[]} />, { wrapper: Wrapper });
    expect(document.body).toBeTruthy();
  });

  it('renders event cards', () => {
    render(<AlumniEvents events={[sampleEvent]} />, { wrapper: Wrapper });
    expect(screen.getByText('Reunion 2026')).toBeTruthy();
    expect(screen.getByText('Annual alumni reunion')).toBeTruthy();
    expect(screen.queryByText('reunion')).toBeNull();
    expect(screen.getByText('Nairobi')).toBeTruthy();
  });

  it('offers an event operations entry point that opens the alumni operations view for that event', async () => {
    alumniTransport.get.mockImplementation(async (url: string) => {
      if (url === '/alumni/events/e1') {
        return { data: { event_id: 'e1', organization_id: 'o1', state: 'published', current_version: 1, published_version: 1, version: null } };
      }
      return { data: { items: [], next_cursor: null, capacity: null, consumed_units: 0, over_capacity: false } };
    });
    render(<AlumniEvents events={[sampleEvent]} />, { wrapper: Wrapper });
    const open = screen.getByRole('button', { name: 'Event operations' });
    expect(open.getAttribute('aria-expanded')).toBe('false');
    expect(alumniTransport.get).not.toHaveBeenCalled(); // nothing is read until an operator opens it
    fireEvent.click(open);
    expect(await screen.findByText('Event operations: Reunion 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close event operations' }).getAttribute('aria-expanded')).toBe('true');
    expect(alumniTransport.get.mock.calls.every(([url]) => String(url).startsWith('/alumni/'))).toBe(true);
  });

  it('renders the denied state when the server does not admit alumni event operations', async () => {
    const { AxiosError, AxiosHeaders } = await import('axios');
    alumniTransport.get.mockRejectedValue(
      new AxiosError('disabled', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 404, statusText: '404', headers: {}, config: { headers: new AxiosHeaders() },
        data: { success: false, data: null, error: { code: 'RELEASE.OPERATION.DISABLED', message: 'disabled' } },
      }),
    );
    render(<AlumniEvents events={[sampleEvent]} />, { wrapper: Wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Event operations' }));
    expect(await screen.findByText('Not available')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });
});

describe('CareerNetworkList', () => {
  it('explains itself when empty instead of rendering a blank grid', () => {
    render(<CareerNetworkList alumni={[]} />, { wrapper: Wrapper });
    expect(screen.getByText('No career profiles yet')).toBeTruthy();
  });

  it('renders career cards with the derived employment and a LinkedIn link', () => {
    render(<CareerNetworkList alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.getByText(/John Doe/)).toBeTruthy();
    expect(screen.getByText(/Acme/)).toBeTruthy();
    expect(screen.getByText('LinkedIn Profile')).toBeTruthy();
  });

  it('does not render a link for a javascript: linkedin_url', () => {
    render(
      <CareerNetworkList alumni={[{ ...sampleAlumnus, linkedin_url: 'javascript:alert(1)' }]} />,
      { wrapper: Wrapper },
    );
    expect(screen.queryByText('LinkedIn Profile')).toBeNull();
  });
});

// ---- BPB-ALUMNI-PROFILE-CONSENT D4 journey anchors (FR-013, US-50.2) ----

const CONTACT_EMAIL = 'amina.private@example.com';
const CONTACT_PHONE = '+254700123456';

/**
 * Opens the read-only consent record from the directory card, with the staff
 * record GET answering `record`. The server body carries verified contact
 * values on purpose: nothing the server sends may surface them.
 */
async function openConsentFromDirectory(record: Record<string, unknown>) {
  consentMocks.get.mockReset();
  consentMocks.get.mockImplementation(routeGets({ record: { data: staffRecord(record) } }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const alumnus = {
    ...sampleAlumnus,
    id: ALUMNI_ID,
    full_name: 'Amina Okafor',
    linkedin_url: null,
    email: CONTACT_EMAIL,
    phone: CONTACT_PHONE,
  } as AlumnusRecord;
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AlumniDirectory alumni={[alumnus]} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  // The card itself never prints a contact value.
  expect(view.container.textContent).not.toContain(CONTACT_EMAIL);
  expect(view.container.textContent).not.toContain(CONTACT_PHONE);
  fireEvent.click(screen.getByRole('button', { name: 'Consent and visibility for Amina Okafor' }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByTestId('field-CONTACT');
  return { dialog, view };
}

const contactValues = {
  email: CONTACT_EMAIL,
  phone: CONTACT_PHONE,
  contacts: [
    { kind: 'EMAIL', value: CONTACT_EMAIL, verified: true },
    { kind: 'PHONE', value: CONTACT_PHONE, verified: true },
  ],
};

function expectNoContactValues(root: HTMLElement) {
  expect(root.textContent).not.toContain(CONTACT_EMAIL);
  expect(root.textContent).not.toContain(CONTACT_PHONE);
  expect(root.querySelector('a[href^="mailto:"]')).toBeNull();
  expect(root.querySelector('a[href^="tel:"]')).toBeNull();
}

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  beforeEach(() => consentMocks.get.mockReset());

  it('journey BP-BLUEPRINT-0689-AC-001 the directory shows no verified contact values and renders an external profile link only when it is validated and granted to the audience', async () => {
    // 1. Validated LinkedIn link released to this staff read: clickable.
    const approved = await openConsentFromDirectory({
      ...contactValues,
      disclosure: { audience: 'STAFF', purpose: 'DIRECTORY', granted_fields: ['CONTACT', 'EXTERNAL_LINK'] },
      external_profile: { destination_class: 'LINKEDIN', url: 'https://www.linkedin.com/in/amina' },
    });
    expectNoContactValues(approved.dialog);
    // CONTACT is never staff-visible, even when the server lists it.
    expect(within(within(approved.dialog).getByTestId('field-CONTACT')).getByText('Not visible')).toBeTruthy();
    const link = await within(approved.dialog).findByRole('link', { name: 'LinkedIn profile (opens in a new tab)' });
    expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/amina');
    expect(link.getAttribute('rel')).toContain('noopener');
    approved.view.unmount();

    // 2. Unvalidated destination class or scheme: shown as not approved, no href.
    for (const external_profile of [
      { destination_class: 'PERSONAL_SITE', url: 'https://amina.example' },
      { destination_class: 'LINKEDIN', url: 'javascript:alert(1)' },
      { destination_class: 'LINKEDIN', url: 'https://linkedin.com.evil.example/in/amina' },
    ]) {
      const denied = await openConsentFromDirectory({ ...contactValues, external_profile });
      expectNoContactValues(denied.dialog);
      expect(await within(denied.dialog).findByText('Link not approved; not shown')).toBeTruthy();
      expect(within(denied.dialog).queryAllByRole('link')).toHaveLength(0);
      expect(denied.dialog.querySelector('a[href]')).toBeNull();
      expect(denied.dialog.textContent).not.toContain(external_profile.url);
      denied.view.unmount();
    }

    // 3. Link not granted to this audience: the server omits it; nothing renders.
    const ungranted = await openConsentFromDirectory({ ...contactValues, external_profile: null });
    expectNoContactValues(ungranted.dialog);
    expect(within(ungranted.dialog).queryAllByRole('link')).toHaveLength(0);
    expect(within(ungranted.dialog).queryByText('Link not approved; not shown')).toBeNull();
    ungranted.view.unmount();
  });

  it('journey BP-BLUEPRINT-0693-AC-001 hostile biography text renders inert and unverified achievements are labelled with separate provenance', async () => {
    const hostile =
      '&lt;script&gt;window.__alumniPwned=1&lt;/script&gt;&lt;img src=x onerror=&quot;window.__alumniPwned=2&quot;&gt; see javascript:alert(1)';
    const { dialog } = await openConsentFromDirectory({
      biography: { text: hostile, verification_label: 'UNVERIFIED' },
      achievements: [
        { text: 'Founded a robotics club', verification_label: 'UNVERIFIED' },
        { text: 'National science prize', verification_label: 'VERIFIED' },
        { text: '&lt;b&gt;Board chair&lt;/b&gt;', verification_label: 'SELF_DECLARED' },
      ],
    });

    const bio = within(dialog).getByTestId('biography-text');
    expect(bio.textContent).toBe(
      '<script>window.__alumniPwned=1</script><img src=x onerror="window.__alumniPwned=2"> see javascript:alert(1)',
    );
    expect(dialog.querySelector('script')).toBeNull();
    expect(dialog.querySelector('img')).toBeNull();
    expect(dialog.querySelector('b')).toBeNull();
    expect(within(bio).queryByRole('link')).toBeNull();
    expect((window as unknown as { __alumniPwned?: number }).__alumniPwned).toBeUndefined();

    // Each achievement carries its own provenance label; only VERIFIED is verified.
    const items = within(dialog).getAllByTestId('achievement');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('Founded a robotics club')).toBeTruthy();
    expect(within(items[0]).getByText('Not verified')).toBeTruthy();
    expect(within(items[0]).queryByText('Verified')).toBeNull();
    expect(within(items[1]).getByText('Verified')).toBeTruthy();
    expect(within(items[1]).queryByText('Not verified')).toBeNull();
    expect(within(items[2]).getByText('<b>Board chair</b>')).toBeTruthy();
    expect(within(items[2]).getByText('Not verified')).toBeTruthy();
  });
});

// Test Coverage Map: PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL, BP-BLUEPRINT-0698-001 (US-44.1, FR-007).
describe('graph-alumni-contribution-model D4 behaviour', () => {
  it('BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time', () => {
    const tz = 'Africa/Nairobi@2026a/gregorian';
    const instants: ContributionInstantMap = {
      offer_at: { local: '2026-03-01T10:00:00', timezone_calendar_version: tz, source: 'offer_operation' },
      receipt_at: null,
      acceptance_at: { local: '2026-04-10T09:15:00', timezone_calendar_version: tz, source: 'acceptance_operation' },
      allocation_at: { local: '2026-04-12T14:00:00', timezone_calendar_version: tz, source: 'finance_allocation' },
      service_completed_at: null,
    };
    const field = (container: HTMLElement, name: string) =>
      container.querySelector(`[data-instant="${name}"]`) as HTMLElement;

    const { container, unmount } = render(<ContributionInstants instants={instants} />);
    // Separate fields, each with its school-local value, calendar version and source.
    expect(field(container, 'offer_at')).toHaveTextContent('2026-03-01 10:00:00');
    expect(field(container, 'offer_at')).toHaveTextContent('source: offer_operation');
    expect(field(container, 'acceptance_at')).toHaveTextContent('2026-04-10 09:15:00');
    expect(field(container, 'acceptance_at')).toHaveTextContent(tz);
    expect(field(container, 'acceptance_at')).toHaveTextContent('source: acceptance_operation');
    expect(field(container, 'acceptance_at')).not.toHaveTextContent('2026-03-01');
    expect(field(container, 'allocation_at')).toHaveTextContent('2026-04-12 14:00:00');
    // Completion is absent until evidenced; it is never filled from the offer.
    expect(field(container, 'service_completed_at')).toHaveTextContent('Not recorded');
    expect(field(container, 'service_completed_at')).not.toHaveTextContent('2026-03-01');
    expect(field(container, 'receipt_at')).toHaveTextContent('Not recorded');
    const before = container.textContent;
    unmount();

    // A changed row created_at alters none of the authoritative instants.
    const withCreatedAt = { ...instants, created_at: '2026-09-30T23:59:59' } as unknown as ContributionInstantMap;
    const again = render(<ContributionInstants instants={withCreatedAt} />);
    expect(again.container.textContent).toBe(before);
    expect(again.container.textContent).not.toContain('2026-09-30');
  });
});
