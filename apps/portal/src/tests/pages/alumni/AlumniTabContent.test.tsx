import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

import {
  AlumniDirectory,
  DonationsTable,
  AlumniEvents,
  MentorsList,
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

const sampleAlumnus: AlumnusRecord = {
  id: 'a1',
  graduation_year: 2020,
  current_occupation: 'Engineer',
  current_company: 'Acme',
  current_location: 'Nairobi',
  is_willing_to_mentor: true,
  linkedin_url: 'https://linkedin.com/in/test',
  bio: 'Passionate engineer',
  students: { first_name: 'John', last_name: 'Doe' },
};

const sampleDonation: DonationRecord = {
  id: 'd1',
  is_anonymous: false,
  donation_type: 'monetary',
  purpose: 'Scholarship',
  currency: 'KES',
  amount: 5000,
  donation_date: '2026-01-01',
  alumni: { students: { first_name: 'John', last_name: 'Doe' } },
};

const sampleEvent: EventRecord = {
  id: 'e1',
  title: 'Reunion 2026',
  description: 'Annual alumni reunion',
  event_type: 'reunion',
  event_date: '2026-06-01',
  location: 'Nairobi',
};

describe('AlumniDirectory', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing with empty list', () => {
    render(<AlumniDirectory alumni={[]} />, { wrapper: Wrapper });
    expect(document.body).toBeTruthy();
  });

  it('renders alumni cards', () => {
    render(<AlumniDirectory alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.getByText(/John/)).toBeTruthy();
    expect(screen.getByText(/Engineer/)).toBeTruthy();
    expect(screen.getByText('Available for Mentorship')).toBeTruthy();
  });

  it('renders class year', () => {
    render(<AlumniDirectory alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.getByText(/Class of 2020/)).toBeTruthy();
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
    expect(screen.getByText('Nairobi')).toBeTruthy();
  });
});

describe('MentorsList', () => {
  it('renders without crashing with empty list', () => {
    render(<MentorsList alumni={[]} />, { wrapper: Wrapper });
    expect(document.body).toBeTruthy();
  });

  it('renders mentor cards with LinkedIn link', () => {
    render(<MentorsList alumni={[sampleAlumnus]} />, { wrapper: Wrapper });
    expect(screen.getByText('LinkedIn Profile')).toBeTruthy();
    expect(screen.getByText('Passionate engineer')).toBeTruthy();
  });
});
