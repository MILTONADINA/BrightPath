import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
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
