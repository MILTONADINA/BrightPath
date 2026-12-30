import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const createEventMutateAsync = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useCalendarEvents', () => ({
  useCreateCalendarEvent: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: createEventMutateAsync, isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

import CreateEventDialog from '@/components/calendar/CreateEventDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateEventDialog', () => {
  it('starts closed with only the Create Event trigger, opens on click, and refuses an empty submit', async () => {
    wrap(<CreateEventDialog />);
    expect(screen.getByText('Create Event')).toBeInTheDocument();
    expect(screen.queryByText('Create New Event')).toBeNull();

    fireEvent.click(screen.getByText('Create Event'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Create New Event')).toBeInTheDocument();

    fireEvent.submit(dialog.querySelector('form') as HTMLFormElement);
    expect(await within(dialog).findByText('Title is required')).toBeInTheDocument();
    expect(createEventMutateAsync).not.toHaveBeenCalled();
  });
});
