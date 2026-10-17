import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }));

const mutate = vi.fn();
const eventState = vi.hoisted(() => ({
  events: [] as Array<Record<string, unknown>>,
  upcoming: [] as Array<Record<string, unknown>>,
  eventsError: null as Error | null,
  upcomingError: null as Error | null,
  eventsRefetch: vi.fn(),
  upcomingRefetch: vi.fn(),
  upcomingLimit: undefined as number | undefined,
}));
vi.mock('@/hooks/queries/useEvents', () => ({
  useEvents: () => ({ data: eventState.events, isLoading: false, error: eventState.eventsError, refetch: eventState.eventsRefetch }),
  useUpcomingEvents: (limit: number) => {
    eventState.upcomingLimit = limit;
    return { data: eventState.upcoming, isLoading: false, error: eventState.upcomingError, refetch: eventState.upcomingRefetch };
  },
  useCreateEvent: () => ({ mutate, isPending: false }),
  useDeleteEvent: () => ({ mutate: vi.fn() }),
}));

// Capture the onSubmit/newEvent the page hands the dialog so we can drive handleCreate.
let capturedProps: { onSubmit: () => void; newEvent: Record<string, unknown> } | null = null;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="errorstate">{title}<button onClick={retry}>Retry</button></div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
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

vi.mock('@/pages/admin/CreateEventDialog', () => ({
  CreateEventDialog: (props: any) => {
    capturedProps = { onSubmit: props.onSubmit, newEvent: props.newEvent };
    return <div data-testid="CreateEventDialog">{props.children || 'CreateEventDialog'}</div>;
  }
}));

import EventManagement from '@/pages/admin/EventManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EventManagement', () => {
  beforeEach(() => {
    toastError.mockClear();
    mutate.mockClear();
    eventState.events = [];
    eventState.upcoming = [];
    eventState.eventsError = null;
    eventState.upcomingError = null;
    eventState.upcomingLimit = undefined;
    capturedProps = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<EventManagement />);
    expect(container).toBeTruthy();
  });

  it('blocks create and toasts when dates are missing (no 400 mutate)', () => {
    wrap(<EventManagement />);
    // Default newEvent has empty start_date/end_date and empty title.
    expect(capturedProps).not.toBeNull();
    capturedProps!.onSubmit();
    expect(mutate).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Title, start date and end date are required');
  });

  it('labels month and upcoming figures as capped response windows', () => {
    eventState.events = [{ id: 'e1', title: 'Assembly', event_type: 'academic', start_date: new Date().toISOString(), location: 'Hall' }];
    eventState.upcoming = [{ id: 'e2', title: 'Sports day', event_type: 'sports', start_date: new Date().toISOString() }];
    wrap(<EventManagement />);
    expect(screen.getByText('Events loaded this month (200 maximum)')).toBeInTheDocument();
    expect(screen.getByText('Upcoming events loaded (5 maximum)')).toBeInTheDocument();
    expect(screen.getByText('This month within loaded page (200 maximum)')).toBeInTheDocument();
    expect(screen.getByText('1 event loaded this month (200 maximum)')).toBeInTheDocument();
    expect(eventState.upcomingLimit).toBe(5);
  });

  it('renders and retries an upcoming-event rejection before its zero KPI', () => {
    eventState.upcomingError = new Error('upcoming outage');
    wrap(<EventManagement />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('Events unavailable');
    expect(screen.queryByText('Upcoming events loaded (5 maximum)')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(eventState.upcomingRefetch).toHaveBeenCalledTimes(1);
  });
});
