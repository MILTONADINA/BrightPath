/**
 * US-46.6 — Capacity and safeguarding are reserved per guest
 * (BP-BLUEPRINT-0705-AC-001), portal half.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));

import { requestAlumniReservation } from '@/lib/api/alumni-event-operations';
import { ReservationsTable } from '../ReservationsTable';
import { classifyAlumniError, describeAlumniError } from '../operation-state';
import { participantsFrom } from '../participants';
import { EVENT_ID, GUEST_ID, RES_ID, httpError, renderWithClient, reservation, routeGet } from './alumni-ops-fixtures';

const SECOND_GUEST = '66666666-6666-4666-8666-666666666666';

function withGuests() {
  return reservation('registered', {
    guest_ids: [GUEST_ID, SECOND_GUEST],
    guests: [
      { id: GUEST_ID, display_name: 'Ama Mensah', state: 'reserved' },
      { id: SECOND_GUEST, display_name: 'Kofi Boateng', state: 'cancelled' },
    ],
  });
}

describe('US-46.6 capacity and safeguarding are reserved per guest', () => {
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
    transport.get.mockImplementation(routeGet({ '/reservations': { items: [withGuests()], next_cursor: null } }));
  });

  it('shows each guest as an individual row with its own state and no guest-count control', async () => {
    renderWithClient(<ReservationsTable eventId={EVENT_ID} />);
    const guestRows = await screen.findAllByTestId('alumni-guest-row');
    expect(guestRows).toHaveLength(2);
    expect(within(guestRows[0]).getByText('Guest: Ama Mensah')).toBeTruthy();
    expect(within(guestRows[0]).getByText('Reserved')).toBeTruthy();
    expect(within(guestRows[1]).getByText('Cancelled')).toBeTruthy();
    // A cancelled guest cannot be cancelled again; there is no count arithmetic anywhere.
    expect(within(guestRows[1]).queryByRole('button')).toBeNull();
    expect(screen.queryByLabelText(/guest count/i)).toBeNull();
    expect(screen.queryByRole('spinbutton')).toBeNull();
  });

  it('cancelling one guest posts only that guest and keeps the reservation', async () => {
    transport.post.mockResolvedValue({ data: { transition_id: 't1', guest_id: GUEST_ID, to_state: 'cancelled' } });
    renderWithClient(<ReservationsTable eventId={EVENT_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel guest Ama Mensah' }));
    expect(screen.getByText(/exactly one place is released/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancel' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = transport.post.mock.calls[0];
    expect(url).toBe(`/alumni/reservations/${RES_ID}/guests/${GUEST_ID}/cancel`);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(transport.post.mock.calls.some(([u]) => u === `/alumni/reservations/${RES_ID}/cancel`)).toBe(false);
  });

  it('only reserved guests of registered reservations become check-in participants', () => {
    const participants = participantsFrom([withGuests(), reservation('waitlisted', { reservation_id: 'w1', alumni_id: 'w-alumnus' })]);
    expect(participants.map((p) => p.label)).toEqual(['Alumnus 44444444', 'Guest: Ama Mensah']);
    expect(participants[1]).toMatchObject({ reservationId: RES_ID, guestId: GUEST_ID });
  });

  it('a reservation request sends individual guest records, never a count', async () => {
    transport.post.mockResolvedValue({ data: { reservation_id: RES_ID } });
    await requestAlumniReservation(
      EVENT_ID,
      { alumni_id: 'a1', guests: [{ display_name: 'Ama Mensah', adult_attested: true, consent_ref: 'c1' }] },
      'intent-g',
    );
    const [, body, config] = transport.post.mock.calls[0];
    expect(body).toEqual({
      alumni_id: 'a1',
      guests: [{ display_name: 'Ama Mensah', adult_attested: true, consent_ref: 'c1' }],
      intent_id: 'intent-g',
    });
    expect(body).not.toHaveProperty('guest_count');
    expect(config.headers['Idempotency-Key']).toBe('intent-g');
  });

  it('names per-guest refusals truthfully (minor, consent, capacity)', () => {
    expect(describeAlumniError(classifyAlumniError(httpError(422, 'ALUMNI.GUEST.MINOR_REFUSED'), 'write')))
      .toBe('Minor guests cannot be admitted.');
    expect(describeAlumniError(classifyAlumniError(httpError(422, 'ALUMNI.GUEST.CONSENT_MISSING'), 'write')))
      .toBe('Each guest needs current consent evidence.');
    expect(describeAlumniError(classifyAlumniError(httpError(422, 'ALUMNI.EVENT.CAPACITY_EXCEEDED'), 'write')))
      .toBe('The event is at capacity. No place was reserved.');
    expect(classifyAlumniError(httpError(422, 'ALUMNI.RESERVATION.WINDOW_NOT_OPEN'), 'write').state).toBe('expired_window');
  });
});
