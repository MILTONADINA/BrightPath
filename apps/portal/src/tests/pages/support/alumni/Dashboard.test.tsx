import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAlumni', () => ({
  // Real /alumni/stats/overview shape (totalContributionAmount + graduationYearBreakdown),
  // not the fabricated graduationClasses/totalDonations the dashboard used to misread as 0.
  useAlumniStats: () => ({ data: { totalAlumni: 120, activeAlumni: 90, totalContributions: 8, totalContributionAmount: 50000, upcomingEvents: 3, graduationYearBreakdown: [{ graduation_year: 2020 }, { graduation_year: 2021 }] }, isLoading: false }),
  useAlumniDirectory: () => ({
    data: [
      { id: 'a1', graduation_year: 2010, current_occupation: 'Engineer', current_company: 'TechCorp' },
      { id: 'a2', graduation_year: 2015, current_occupation: 'Doctor', current_company: 'City Hospital' },
    ],
    isLoading: false
  }),
  useAlumniEvents: () => ({
    data: [
      { id: 'e1', title: 'Annual Reunion', event_date: '2025-12-01', location: 'School Hall', event_type: 'reunion' }
    ]
  }),
  useAlumniDonations: () => ({
    data: [
      { id: 'd1', amount: 5000, purpose: 'Library Fund' }
    ]
  }),
  useCreateAlumniEvent: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

vi.mock('@/lib/api/alumni', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  )
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import AlumniDashboard from '@/pages/support/alumni/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AlumniDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AlumniDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Alumni Dashboard heading', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Alumni Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getByText, getAllByText } = wrap(<AlumniDashboard />);
    expect(getByText('Registered Alumni')).toBeTruthy();
    expect(getByText('Graduation Classes')).toBeTruthy();
    // "Upcoming Events" appears in stat card and may appear in tab content
    expect(getAllByText('Upcoming Events').length).toBeGreaterThan(0);
    expect(getByText('Total Donations')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<AlumniDashboard />);
    expect(getByTestId('tab-directory')).toBeTruthy();
    expect(getByTestId('tab-events')).toBeTruthy();
    expect(getByTestId('tab-donations')).toBeTruthy();
    expect(getByTestId('tab-outreach')).toBeTruthy();
  });

  it('renders alumni in directory tab', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText(/Class of 2010/)).toBeTruthy();
    expect(getByText(/Class of 2015/)).toBeTruthy();
  });

  it('renders event in events tab', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Annual Reunion')).toBeTruthy();
  });

  it('renders donation in donations tab', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Library Fund')).toBeTruthy();
  });

  it('renders Newsletter button', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Newsletter')).toBeTruthy();
  });

  it('renders Create Event button', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Create Event')).toBeTruthy();
  });

  it('renders stat counts from mocked data', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('120')).toBeTruthy();
  });

  it('keeps Create disabled until both title and date are supplied', () => {
    const { getByText, getByPlaceholderText, container } = wrap(<AlumniDashboard />);
    // Open the Create Alumni Event dialog (header button).
    fireEvent.click(getByText('Create Event'));

    const createBtn = getByText('Create') as HTMLButtonElement;
    // No title, no date -> disabled.
    expect(createBtn.disabled).toBe(true);

    // Title only -> still disabled because backend requires event_date (@IsDateString).
    fireEvent.change(getByPlaceholderText('Event title'), { target: { value: 'Class of 2020 Reunion' } });
    expect(createBtn.disabled).toBe(true);

    // Title + date -> enabled.
    const dateInput = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(dateInput.required).toBe(true);
    fireEvent.change(dateInput, { target: { value: '2026-08-01' } });
    expect(createBtn.disabled).toBe(false);
  });
});
