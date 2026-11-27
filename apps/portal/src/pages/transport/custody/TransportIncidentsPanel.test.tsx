/**
 * Feature 38 row US-38.7 (BP-TRANSPORT-INCIDENT-001, FR-009/FR-010): the
 * officer's incident report list and human escalation. A report is never
 * shown as a finding or settled safety status; escalation is a recorded human
 * act and the portal makes no outbound call besides the escalation POST; the
 * physical emergency process is always shown; Escalate is denied by default.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { TransportIncidentsPanel } from './TransportIncidentsPanel';

const INCIDENT = '44444444-4444-4444-8444-444444444444';
const TRIP = '22222222-2222-4222-8222-222222222222';
const GRANTED = ['transport.incident.escalate'];
const PREJUDGING = /\b(?:finding|findings|confirmed|safe|safely|guilty|substantiated)\b/i;

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function page(escalationState: 'none' | 'escalated', nextCursor: string | null = null) {
  return {
    data: {
      data: [{ id: INCIDENT, tripId: TRIP, kind: 'breakdown', escalationState, location: { present: true, label: 'Stop 3' }, capturedAt: '2026-11-12T06:55:00Z' }],
      meta: { limit: 25, nextCursor },
    },
  };
}

describe('US-38.7 incident reports and escalation (portal)', () => {
  const fetchSpy = vi.fn();
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    fetchSpy.mockReset();
    vi.stubGlobal('fetch', fetchSpy);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('lists reports with minimum fields as reports, never findings, and shows the physical emergency process', async () => {
    api.get.mockResolvedValueOnce(page('none'));
    wrap(<TransportIncidentsPanel />);
    await screen.findByTestId(`incident-${INCIDENT}`);
    expect(api.get).toHaveBeenCalledWith('/transport/incidents', { params: { limit: '25' } });
    expect(screen.getByTestId('physical-emergency-process').textContent).toContain('physical emergency process');
    expect(screen.getByText('Incident reports')).toBeTruthy();
    expect(document.body.textContent ?? '').not.toMatch(PREJUDGING);
    // Deny by default: no grant, no Escalate action and no write.
    expect(screen.queryByRole('button', { name: 'Escalate' })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('records an escalation as a human act with authority class, reason and intent id; no other outbound call', async () => {
    api.get.mockResolvedValueOnce(page('none')).mockResolvedValueOnce(page('escalated'));
    api.post.mockResolvedValueOnce({
      data: {
        escalation: { id: 'esc-1', incidentId: INCIDENT, authorityClass: 'emergency_services', escalatedAt: '2026-11-12T07:00:00Z' },
        incident: { id: INCIDENT, escalationState: 'escalated' },
        outboundContact: 'never',
        duplicate: false,
      },
    });
    wrap(<TransportIncidentsPanel grantedCapabilities={GRANTED} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Escalate' }));
    expect(screen.getByText(/BrightPath contacts no one automatically/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Authority class'), { target: { value: 'emergency_services' } });
    fireEvent.change(screen.getByLabelText('Why you are escalating'), { target: { value: 'Driver reported the vehicle stopped on a highway shoulder' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record escalation' }));

    await screen.findByText('Escalation recorded. BrightPath contacted no one.');
    await waitFor(() => expect(screen.getByText('Escalated by staff')).toBeTruthy());

    expect(api.post).toHaveBeenCalledTimes(1);
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe(`/transport/incidents/${INCIDENT}/escalations`);
    expect(body).toMatchObject({ authority_class: 'emergency_services', reason: 'Driver reported the vehicle stopped on a highway shoulder' });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    for (const [p] of api.get.mock.calls) expect(p).toBe('/transport/incidents');
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(document.body.textContent ?? '').not.toMatch(PREJUDGING);
  });

  it('shows the manual procedure and reuses the intent id when the escalation is unconfirmed', async () => {
    api.get.mockResolvedValue(page('none'));
    api.post.mockRejectedValueOnce({ request: {} }).mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'TRANSPORT.ACTOR.NOT_AUTHORIZED' } } } });
    wrap(<TransportIncidentsPanel grantedCapabilities={GRANTED} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Escalate' }));
    fireEvent.change(screen.getByLabelText('Authority class'), { target: { value: 'emergency_services' } });
    fireEvent.change(screen.getByLabelText('Why you are escalating'), { target: { value: 'Learner unwell on board' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record escalation' }));
    await screen.findByTestId('transport-manual-procedure');
    expect(screen.queryByText(/Escalation recorded/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Record escalation' }));
    await screen.findByText('You are not able to escalate this report.');
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(screen.getByText('Not escalated')).toBeTruthy();
  });

  it('pages with the opaque cursor and never asks for more than 100', async () => {
    api.get.mockResolvedValueOnce(page('none', 'cursor-1')).mockResolvedValueOnce({ data: { data: [], meta: { limit: 25, nextCursor: null } } });
    wrap(<TransportIncidentsPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show older reports' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(api.get.mock.calls[1]).toEqual(['/transport/incidents', { params: { limit: '25', after: 'cursor-1' } }]);
    for (const [, opts] of api.get.mock.calls) expect(Number(opts.params.limit)).toBeLessThanOrEqual(100);
  });
});
