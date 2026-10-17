import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockToast = vi.fn();
const mockCreateITTicket = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/dashboard', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

vi.mock('@/lib/api/itSupport', () => ({ createITTicket: (...args: unknown[]) => mockCreateITTicket(...args) }));

// NOTE: do NOT mock @/components/ui/button — the real MUI button renders
// aria-label/text correctly; a naive native-<button> mock drops them when the
// sx object prop is spread, leaving the FAB unqueryable.

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

// Render the category Select as a native <select> so onValueChange is testable.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => (
    <select data-testid="category-select" onChange={(e) => onValueChange?.(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

import { HelpReportFAB } from '@/components/common/HelpReportFAB';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Query by accessible name / role via testing-library — NOT CSS attribute
// selectors. jsdom's selector engine (nwsapi) parses the `&` in
// [aria-label="Help & Support"] as the CSS nesting operator, so that selector
// silently never matches even though the element is present. getByRole reads
// the accessibility tree instead, so the ampersand is handled correctly.
const openDialog = () => fireEvent.click(screen.getByRole('button', { name: 'Help & Support' }));

const fillForm = () => {
  openDialog();
  fireEvent.change(screen.getByTestId('category-select'), { target: { value: 'bug' } });
  fireEvent.change(screen.getByTestId('textarea'), { target: { value: 'Something is broken' } });
};

const clickSubmit = () => {
  fireEvent.click(screen.getByRole('button', { name: /Submit Ticket/ }));
};

describe('HelpReportFAB', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateITTicket.mockResolvedValue({ id: 'real-ticket-123' });
  });

  it('renders HelpReportFAB without crashing', () => {
    const { container } = wrap(<HelpReportFAB />);
    expect(container).toBeTruthy();
  });

  it('submits a real ticket via createITTicket and shows the returned id', async () => {
    wrap(<HelpReportFAB />);
    fillForm();
    clickSubmit();

    await waitFor(() => expect(mockCreateITTicket).toHaveBeenCalledTimes(1));

    const [tenantId, input] = mockCreateITTicket.mock.calls[0];
    expect(tenantId).toBe('t1');
    expect(input.category).toBe('bug');
    // requested_by is server-derived from the JWT (anti-spoof) and is no longer
    // sent from the client; the requester id is preserved in the context JSON
    // appended to the description instead.
    expect(input).not.toHaveProperty('requested_by');
    expect(input.description).toContain('"user_id":"u1"');
    expect(input.priority).toBe('normal');
    expect(input.description).toContain('Something is broken');

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Ticket submitted', description: expect.stringContaining('real-ticket-123') }),
      ),
    );
  });

  it('does NOT toast success when the API call fails', async () => {
    mockCreateITTicket.mockRejectedValue(new Error('Backend unavailable'));
    wrap(<HelpReportFAB />);
    fillForm();
    clickSubmit();

    await waitFor(() => expect(mockCreateITTicket).toHaveBeenCalledTimes(1));

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Submission failed', variant: 'destructive' }),
      ),
    );

    // Never reports a success toast on error.
    expect(mockToast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Ticket submitted' }),
    );
  });

  it('blocks submission and warns when required fields are missing', () => {
    wrap(<HelpReportFAB />);
    openDialog();
    clickSubmit();

    expect(mockCreateITTicket).not.toHaveBeenCalled();
  });
});
