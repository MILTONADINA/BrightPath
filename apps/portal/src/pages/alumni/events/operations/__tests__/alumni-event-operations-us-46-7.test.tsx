/**
 * US-46.7 — Fee clearance and accommodations come from their own authorities
 * (BP-BLUEPRINT-0706-AC-001), portal half.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));

import { fetchAlumniAccommodationBasis, type AlumniOperationsViewItem } from '@/lib/api/alumni-event-operations';
import { OperatorViewPanel } from '../OperatorViewPanel';
import { EVENT_ID, RES_ID, httpError, operationsView, renderWithClient, routeGet } from './alumni-ops-fixtures';

const ACCOMMODATION = { id: 'acc-1', reservation_id: RES_ID, operational_adjustment: 'Step-free access needed' };

function row(overrides: Partial<AlumniOperationsViewItem> = {}): AlumniOperationsViewItem {
  return { reservation_id: RES_ID, state: 'registered', event_version: 2, guest_count: 1, accommodations: [ACCOMMODATION] as AlumniOperationsViewItem['accommodations'], ...overrides };
}

describe('US-46.7 fee clearance and accommodations use their own authorities', () => {
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
  });

  it('shows server counts, fee clearance as read from finance and operational text only', async () => {
    transport.get.mockImplementation(
      routeGet({
        '/operations-view': operationsView({
          capacity: 40,
          consumed_units: 12,
          items: [
            row({ fee_clearance: 'CLEARED' }),
            row({ reservation_id: 'r2', fee_clearance: 'UNKNOWN', accommodations: [] }),
            row({ reservation_id: 'r3', fee_clearance: 'NOT_APPLICABLE', accommodations: [] }),
            row({ reservation_id: 'r4', accommodations: [] }),
          ],
        }),
      }),
    );
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    expect(await screen.findByText('40')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Fee cleared (finance)')).toBeTruthy();
    expect(screen.getByText('Fee status unknown')).toBeTruthy(); // never "cleared" when unreconciled
    expect(screen.getByText('No fee for this event')).toBeTruthy();
    expect(screen.getByText('Fee status not shown to you')).toBeTruthy(); // no finance read capability
    expect(screen.getByText('Step-free access needed')).toBeTruthy();
    // There is no control that sets or clears a payment flag.
    expect(screen.queryByRole('button', { name: /paid|clear fee|mark paid/i })).toBeNull();
  });

  it('warns when more places are held than capacity without cancelling anyone', async () => {
    transport.get.mockImplementation(
      routeGet({ '/operations-view': operationsView({ capacity: 1, consumed_units: 2, over_capacity: true, items: [row()] }) }),
    );
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    expect(await screen.findByText(/More places are held than the current capacity/)).toBeTruthy();
  });

  it('a restricted-basis 404 renders as absent with no hint of why', async () => {
    transport.get.mockImplementation(
      routeGet({
        '/operations-view': operationsView({ items: [row()] }),
        '/accommodation-basis': httpError(404, 'ALUMNI.RESERVATION.NOT_FOUND'),
      }),
    );
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Restricted details' }));
    expect(await screen.findByTestId('alumni-basis-absent')).toBeTruthy();
    expect(screen.queryByText('Not found')).toBeNull();
    await expect(fetchAlumniAccommodationBasis(RES_ID)).resolves.toBeNull();
  });

  it('shows the restricted basis only when the backend returns it', async () => {
    transport.get.mockImplementation(
      routeGet({
        '/operations-view': operationsView({ items: [row()] }),
        '/accommodation-basis': { reservation_id: RES_ID, items: [{ id: 'b1', basis: 'Uses a wheelchair', created_at: 'x' }] },
      }),
    );
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    expect(screen.queryByText('Uses a wheelchair')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Restricted details' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Uses a wheelchair')).toBeTruthy();
    expect(within(dialog).getByText(/Every read is recorded/)).toBeTruthy();
  });

  it('records an accommodation with operational text and a separate restricted basis', async () => {
    transport.get.mockImplementation(routeGet({ '/operations-view': operationsView({ items: [row({ accommodations: [] })] }) }));
    transport.post.mockResolvedValue({ data: ACCOMMODATION });
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Record accommodation' }));
    const save = screen.getByRole('button', { name: 'Save accommodation' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Operational adjustment/), { target: { value: 'Step-free access needed' } });
    fireEvent.change(screen.getByLabelText(/Protected basis/), { target: { value: 'Uses a wheelchair' } });
    fireEvent.click(save);
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = transport.post.mock.calls[0];
    expect(url).toBe(`/alumni/reservations/${RES_ID}/accommodation`);
    expect(body).toMatchObject({ operational_adjustment: 'Step-free access needed', protected_basis: 'Uses a wheelchair' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('omits an empty protected basis instead of sending a blank field', async () => {
    transport.get.mockImplementation(routeGet({ '/operations-view': operationsView({ items: [row({ accommodations: [] })] }) }));
    transport.post.mockResolvedValue({ data: ACCOMMODATION });
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Record accommodation' }));
    fireEvent.change(screen.getByLabelText(/Operational adjustment/), { target: { value: 'Seat near exit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save accommodation' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    expect(transport.post.mock.calls[0][1]).not.toHaveProperty('protected_basis');
  });

  it('a denied operator view renders the denied state', async () => {
    transport.get.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderWithClient(<OperatorViewPanel eventId={EVENT_ID} />);
    expect(await screen.findByText('Not available')).toBeTruthy();
  });
});
