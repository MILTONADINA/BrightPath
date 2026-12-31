/**
 * FR-007 (BP-GLOBAL-AC-008): every ICT screen has loading, empty, error,
 * offline and denied states, keyboard operation and screen-reader names, with
 * status in text and plain, locale-neutral wording. Behaviour test.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { envelopeError, page, renderWithQuery, TICKET } from './ict-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
let online = true;

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: vi.fn(),
  },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u-1', tenant_id: 't-1' } }) }));
vi.mock('@/lib/utils/timezone', () => ({ useTenantTimezone: () => 'Africa/Nairobi' }));

import { TicketsPanel } from '@/pages/support/it/ITTabContent';
import ITSupportDashboard from '@/pages/support/it/Dashboard';
import { ICT_TICKET_STATUSES } from '@/components/ict-support/ict-types';
import { IctOfflineBanner } from '@/components/ict-support/IctViewStates';
import { IntegrationChangePanels } from '@/components/ict-support/IntegrationChangePanels';

const STATS = { openTickets: 1, resolvedToday: 0, activeDevices: 2, criticalIssues: 0 };

function routeGets(map: Record<string, () => Promise<unknown>>) {
  mockGet.mockImplementation((url: string) => (map[url] ?? (() => Promise.resolve({ data: { capabilities: [] } })))());
}

describe('feature 20 BP-GLOBAL-AC-008 FR-007 ICT screens: states, keyboard and screen-reader names', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online = true;
  });

  it('shows a named loading skeleton while tickets load', async () => {
    routeGets({ '/it-support/tickets': () => new Promise(() => undefined) });
    renderWithQuery(<TicketsPanel />);
    expect(await screen.findByRole('status', { name: 'Loading tickets' })).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the empty state only for a genuinely empty list', async () => {
    routeGets({ '/it-support/tickets': () => Promise.resolve(page([])) });
    renderWithQuery(<TicketsPanel />);
    expect(await screen.findByText('No open tickets')).toBeInTheDocument();
  });

  it('shows an error with retry and the request id, never an empty list', async () => {
    let calls = 0;
    routeGets({
      '/it-support/tickets': () => (++calls === 1
        ? Promise.reject(envelopeError(500, 'INTERNAL_SERVER_ERROR', 'req-abc'))
        : Promise.resolve(page([TICKET]))),
    });
    renderWithQuery(<TicketsPanel />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('req-abc');
    expect(screen.queryByText('No open tickets')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /open ticket: projector/i })).toBeInTheDocument();
  });

  it('shows the denied state for a missing capability, with no record detail', async () => {
    routeGets({ '/it-support/tickets': () => Promise.reject(envelopeError(403, 'FORBIDDEN')) });
    renderWithQuery(<TicketsPanel />);
    const denied = await screen.findByTestId('ict-denied');
    expect(denied).toHaveTextContent('You do not have access to this.');
    expect(denied).not.toHaveTextContent('req-123');
  });

  it('names every ticket row and states status and priority in text', async () => {
    routeGets({ '/it-support/tickets': () => Promise.resolve(page([TICKET])) });
    renderWithQuery(<TicketsPanel />);
    const row = await screen.findByRole('button', { name: /open ticket: projector in room 4 does not turn on\. status: open\. normal priority/i });
    expect(row).toHaveTextContent('Status: Open');
  });

  it('shows the offline banner as a polite status, promising no queued write', () => {
    online = false;
    renderWithQuery(<IctOfflineBanner />);
    const banner = screen.getByTestId('ict-offline-banner');
    expect(banner).toHaveAttribute('aria-live', 'polite');
    expect(banner).toHaveTextContent('nothing will be sent later');
  });

  it('create dialog is keyboard complete, shows the no-secrets notice and returns focus', async () => {
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: STATS }),
      '/it-support/tickets': () => Promise.resolve(page([])),
    });
    const user = userEvent.setup();
    renderWithQuery(<ITSupportDashboard />);
    const opener = await screen.findByRole('button', { name: 'New ticket' });
    opener.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'New support ticket' });
    expect(dialog).toHaveTextContent('Do not paste passwords, codes');
    expect(screen.getByRole('textbox', { name: /title/i })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('ties bound violations to the field in text', async () => {
    routeGets({ '/it-support/stats': () => Promise.resolve({ data: STATS }), '/it-support/tickets': () => Promise.resolve(page([])) });
    const user = userEvent.setup();
    renderWithQuery(<ITSupportDashboard />);
    await user.click(await screen.findByRole('button', { name: 'New ticket' }));
    const title = screen.getByRole('textbox', { name: /title/i });
    await user.click(title);
    await user.paste('x'.repeat(121));
    await user.click(screen.getByRole('button', { name: /submit ticket/i }));
    expect(title).toHaveAccessibleDescription(/120 characters or fewer/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows the server redaction notice before closing the create dialog', async () => {
    routeGets({ '/it-support/stats': () => Promise.resolve({ data: STATS }), '/it-support/tickets': () => Promise.resolve(page([])) });
    mockPost.mockResolvedValue({
      data: {
        ticket: TICKET,
        notices: [{ code: 'ICT.CONTENT.REDACTED', removed: ['password'], message: 'A password was removed before saving.' }],
        replayed: false,
      },
    });
    const user = userEvent.setup();
    renderWithQuery(<ITSupportDashboard />);
    await user.click(await screen.findByRole('button', { name: 'New ticket' }));
    await user.type(screen.getByRole('textbox', { name: /title/i }), 'Wifi down');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /category/i }));
    await user.click(await screen.findByRole('option', { name: 'Network' }));
    await user.click(screen.getByRole('button', { name: /submit ticket/i }));
    const notice = await screen.findByTestId('ict-redaction-notice');
    expect(notice).toHaveTextContent('A password was removed before saving.');
    expect(notice).toHaveTextContent('Removed: password.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('uses the backend status vocabulary only (no on_hold)', () => {
    expect(ICT_TICKET_STATUSES).toEqual(['open', 'in_progress', 'resolved', 'closed']);
  });

  it('meets the 48px target on primary controls', async () => {
    routeGets({ '/it-support/stats': () => Promise.resolve({ data: STATS }), '/it-support/tickets': () => Promise.resolve(page([])) });
    renderWithQuery(<ITSupportDashboard />);
    const button = await screen.findByRole('button', { name: 'New ticket' });
    const style = getComputedStyle(button);
    expect(style.minHeight).toBe('48px');
    expect(style.minWidth).toBe('48px');
  });

  const PROPOSER = { data: { capabilities: ['ict.integration.propose', 'ict.service.read'] } };
  const NO_RECORDS = 'No service records are available to you.';

  it('the service picker shows a failed read as an error with retry, never as no records', async () => {
    let calls = 0;
    routeGets({
      '/it-support/capabilities': () => Promise.resolve(PROPOSER),
      '/it-support/services': () => (++calls === 1
        ? Promise.reject(envelopeError(500, 'INTERNAL_SERVER_ERROR', 'req-svc'))
        : Promise.resolve(page([{ id: 'svc-1', name: 'Mail service' }]))),
    });
    renderWithQuery(<IntegrationChangePanels />);
    expect((await screen.findByText('req-svc')).closest('[role="alert"]')).not.toBeNull();
    expect(screen.queryByText(NO_RECORDS)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByText('req-svc')).not.toBeInTheDocument());
  });

  it('the service picker says it is loading instead of claiming there are no records', async () => {
    routeGets({
      '/it-support/capabilities': () => Promise.resolve(PROPOSER),
      '/it-support/services': () => new Promise(() => undefined),
    });
    renderWithQuery(<IntegrationChangePanels />);
    expect(await screen.findByText('Loading service dependencies')).toBeInTheDocument();
    expect(screen.queryByText(NO_RECORDS)).not.toBeInTheDocument();
  });

  it('the service picker reaches a record beyond the first page', async () => {
    routeGets({ '/it-support/capabilities': () => Promise.resolve(PROPOSER) });
    const capabilities = mockGet.getMockImplementation();
    mockGet.mockImplementation((url: string, config?: { params?: { after?: string } }) => {
      if (url !== '/it-support/services') return capabilities?.(url);
      return Promise.resolve(config?.params?.after === 'next-1'
        ? page([{ id: 'svc-2', name: 'Library service' }])
        : page([{ id: 'svc-1', name: 'Mail service' }], 'next-1'));
    });
    const user = userEvent.setup();
    renderWithQuery(<IntegrationChangePanels />);
    await user.click(await screen.findByRole('button', { name: 'Show more service records' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /service records/i })).not.toBeInTheDocument());
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /service/i }));
    expect(await screen.findByRole('option', { name: 'Library service' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Mail service' })).toBeInTheDocument();
  });

  it('a failed capability read is an error with retry on the dashboard, not silently missing sections', async () => {
    let calls = 0;
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: STATS }),
      '/it-support/tickets': () => Promise.resolve(page([])),
      '/it-support/capabilities': () => (++calls === 1
        ? Promise.reject(envelopeError(500, 'INTERNAL_SERVER_ERROR', 'req-cap'))
        : Promise.resolve({ data: { capabilities: ['ict.inventory.read'] } })),
    });
    renderWithQuery(<ITSupportDashboard />);
    expect((await screen.findByText('req-cap')).closest('[role="alert"]')).not.toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('tab', { name: 'Devices' })).toBeInTheDocument();
    expect(screen.queryByText('req-cap')).not.toBeInTheDocument();
  });
});
