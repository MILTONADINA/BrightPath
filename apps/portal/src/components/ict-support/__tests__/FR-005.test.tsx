/**
 * FR-005 (BP-RELEASE-AC-001): an operation the release profile does not name
 * has no reachable success path. The portal discriminates the registered
 * disabled-operation response by error code (never by status) and renders the
 * denied state; capability-gated controls are absent without the capability.
 * Behaviour test (presentation layer; the server remains the enforcement).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { envelopeError, renderWithQuery, TICKET } from './ict-test-utils';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u-9', tenant_id: 't-1' } }) }));
vi.mock('@/lib/utils/timezone', () => ({ useTenantTimezone: () => 'UTC' }));

import ITSupportDashboard from '@/pages/support/it/Dashboard';
import { TicketDetailDrawer } from '@/components/ict-support/TicketDetailDrawer';
import { classifyIctError } from '@/components/ict-support/ict-errors';

function routeGets(map: Record<string, () => Promise<unknown>>) {
  mockGet.mockImplementation((url: string) => (map[url] ?? (() => Promise.resolve({ data: { capabilities: [] } })))());
}

describe('FR-005 disabled ICT operations have no reachable success path in the portal', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    [404, 'RELEASE.OPERATION.DISABLED'],
    [503, 'RELEASE.AUTHORITY.UNAVAILABLE'],
  ])('renders only the denied state for %s %s', async (status, code) => {
    routeGets({
      '/it-support/stats': () => Promise.reject(envelopeError(status, code)),
      '/it-support/tickets': () => Promise.reject(envelopeError(status, code)),
    });
    renderWithQuery(<ITSupportDashboard />);
    expect(await screen.findByTestId('ict-denied')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New ticket' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('discriminates by code, not by HTTP status', () => {
    expect(classifyIctError(envelopeError(404, 'RELEASE.OPERATION.DISABLED')).kind).toBe('disabled');
    expect(classifyIctError(envelopeError(404, 'ICT.RESOURCE.NOT_FOUND')).kind).toBe('not_found');
    expect(classifyIctError(envelopeError(503, 'SERVICE_UNAVAILABLE')).kind).toBe('unknown');
    expect(classifyIctError(envelopeError(403, 'FORBIDDEN')).kind).toBe('denied');
  });

  it('hides devices, services and integration tabs when the server grants no capability', async () => {
    routeGets({
      '/it-support/stats': () => Promise.reject(envelopeError(403, 'FORBIDDEN')),
      '/it-support/tickets': () => Promise.resolve({ data: [], meta: { hasMore: false, nextCursor: null } }),
      '/it-support/capabilities': () => Promise.reject(envelopeError(404, 'RELEASE.OPERATION.DISABLED')),
    });
    renderWithQuery(<ITSupportDashboard />);
    const tablist = await screen.findByRole('tablist');
    expect(within(tablist).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Tickets']);
  });

  it('shows assign and status actions only with the matching capability', async () => {
    routeGets({
      [`/it-support/tickets/${TICKET.id}`]: () => Promise.resolve({ data: TICKET }),
      '/it-support/capabilities': () => Promise.resolve({ data: { capabilities: [] } }),
    });
    const { unmount } = renderWithQuery(<TicketDetailDrawer ticketId={TICKET.id} onClose={vi.fn()} />);
    expect(await screen.findByText(TICKET.title)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assign to me' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start work' })).not.toBeInTheDocument();
    unmount();

    routeGets({
      [`/it-support/tickets/${TICKET.id}`]: () => Promise.resolve({ data: TICKET }),
      '/it-support/capabilities': () => Promise.resolve({ data: { capabilities: ['ict.ticket.assign', 'ict.ticket.close'] } }),
    });
    renderWithQuery(<TicketDetailDrawer ticketId={TICKET.id} onClose={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Assign to me' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start work' })).toBeInTheDocument();
  });

  it('offers no integration apply control to anyone (O-20-1)', async () => {
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: { openTickets: 0, resolvedToday: 0, activeDevices: 0, criticalIssues: 0 } }),
      '/it-support/tickets': () => Promise.resolve({ data: [], meta: { hasMore: false, nextCursor: null } }),
      '/it-support/capabilities': () => Promise.resolve({ data: { capabilities: ['ict.integration.propose', 'ict.integration.review'] } }),
    });
    renderWithQuery(<ITSupportDashboard />);
    expect(await screen.findByRole('tab', { name: 'Integration changes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /apply/i })).not.toBeInTheDocument();
  });
});
