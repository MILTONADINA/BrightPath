/**
 * US-46.4 — Registrations are idempotent, versioned and keep history
 * (BP-BLUEPRINT-0703-AC-001, BP-BLUEPRINT-0707-AC-001), portal half.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));

import {
  cancelAlumniReservation,
  listAlumniEventReservations,
} from '@/lib/api/alumni-event-operations';
import { useCancelAlumniReservation } from '@/hooks/useAlumniEventOperations';
import { ReservationsTable } from '../ReservationsTable';
import { EVENT_ID, RES_ID, httpError, networkError, renderWithClient, reservation, routeGet } from './alumni-ops-fixtures';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('US-46.4 registrations are idempotent, versioned and keep history', () => {
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
  });

  it('sends the same value as Idempotency-Key header and body intent_id on cancel', async () => {
    transport.post.mockResolvedValue({ data: { transition_id: 't1' } });
    await cancelAlumniReservation(RES_ID, 'intent-abc');
    const [url, body, config] = transport.post.mock.calls[0];
    expect(url).toBe(`/alumni/reservations/${RES_ID}/cancel`);
    expect(body).toEqual({ intent_id: 'intent-abc' });
    expect(config.headers['Idempotency-Key']).toBe('intent-abc');
  });

  it('reads reservations as keyset pages capped at 100', async () => {
    transport.get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    await listAlumniEventReservations(EVENT_ID, { limit: 500, cursor: RES_ID });
    expect(transport.get.mock.calls[0][1]).toEqual({ params: { limit: 100, cursor: RES_ID } });
  });

  it('reuses the same intent after a lost response and retires it after a definitive answer', async () => {
    transport.post
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce({ data: { transition_id: 't1', to_state: 'cancelled' } })
      .mockResolvedValueOnce({ data: { transition_id: 't2', to_state: 'cancelled' } });
    const { result } = renderHook(() => useCancelAlumniReservation(EVENT_ID), { wrapper });

    await act(async () => { await result.current.run({ reservationId: RES_ID }); });
    expect(result.current.error?.state).toBe('indeterminate');
    const firstIntent = transport.post.mock.calls[0][1].intent_id;
    expect(result.current.pendingIntent({ reservationId: RES_ID })).toBe(firstIntent);

    await act(async () => { await result.current.run({ reservationId: RES_ID }); });
    expect(transport.post.mock.calls[1][1].intent_id).toBe(firstIntent);
    expect(transport.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(firstIntent);
    expect(result.current.pendingIntent({ reservationId: RES_ID })).toBeUndefined();

    await act(async () => { await result.current.run({ reservationId: RES_ID }); });
    expect(transport.post.mock.calls[2][1].intent_id).not.toBe(firstIntent);
  });

  it('a duplicate-active conflict is definitive: the intent is retired and the conflict shown', async () => {
    transport.post.mockRejectedValueOnce(httpError(409, 'ALUMNI.RESERVATION.DUPLICATE_ACTIVE'));
    const { result } = renderHook(() => useCancelAlumniReservation(EVENT_ID), { wrapper });
    await act(async () => { await result.current.run({ reservationId: RES_ID }); });
    expect(result.current.error?.state).toBe('conflict');
    expect(result.current.pendingIntent({ reservationId: RES_ID })).toBeUndefined();
  });

  it('shows every lifecycle state as text plus icon chips', async () => {
    const states = ['requested', 'capacity_held', 'registered', 'waitlisted', 'cancelled', 'expired', 'corrected'] as const;
    transport.get.mockImplementation(
      routeGet({
        '/reservations': {
          items: states.map((s, i) => reservation(s, { reservation_id: `${RES_ID.slice(0, 35)}${i}` })),
          next_cursor: null,
        },
      }),
    );
    renderWithClient(<ReservationsTable eventId={EVENT_ID} />);
    for (const label of ['Requested', 'Held', 'Registered', 'Waitlisted', 'Cancelled', 'Expired', 'Corrected']) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
    // Terminal states offer no cancel; active states do.
    expect(screen.getAllByRole('button', { name: 'Cancel reservation' })).toHaveLength(4);
  });

  it('opens the history drawer with appended transitions (cancel then re-register keeps both)', async () => {
    transport.get.mockImplementation(
      routeGet({
        '/reservations': { items: [reservation('registered')], next_cursor: null },
        '/transitions': {
          items: [
            { transition_id: 'a', receipt_id: 'r-a', reservation_id: RES_ID, guest_id: null, from_state: null, to_state: 'requested', kind: 'TRANSITION', event_version: 2, occurred_at: 'x', occurred_local: '2026-12-01T12:00', intent_id: 'i1' },
            { transition_id: 'b', receipt_id: 'r-b', reservation_id: RES_ID, guest_id: null, from_state: 'requested', to_state: 'registered', kind: 'TRANSITION', event_version: 2, occurred_at: 'x', occurred_local: '2026-12-01T12:00', intent_id: 'i1' },
            { transition_id: 'c', receipt_id: 'r-c', reservation_id: RES_ID, guest_id: null, from_state: 'registered', to_state: 'registered', kind: 'VERSION_CARRIED', event_version: 3, occurred_at: 'x', occurred_local: '2026-12-02T08:00', intent_id: 'i2' },
          ],
        },
      }),
    );
    renderWithClient(<ReservationsTable eventId={EVENT_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'History' }));
    const drawer = await screen.findByRole('dialog');
    await waitFor(() => expect(within(drawer).getAllByTestId('alumni-transition')).toHaveLength(3));
    expect(within(drawer).getByText(/Carried to a new event version/)).toBeTruthy();
  });

  it('confirms before cancelling and sends one cancel with an intent', async () => {
    transport.get.mockImplementation(routeGet({ '/reservations': { items: [reservation('registered')], next_cursor: null } }));
    transport.post.mockResolvedValue({ data: { transition_id: 't1' } });
    renderWithClient(<ReservationsTable eventId={EVENT_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel reservation' }));
    expect(transport.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancel' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    expect(transport.post.mock.calls[0][0]).toBe(`/alumni/reservations/${RES_ID}/cancel`);
    expect(typeof transport.post.mock.calls[0][1].intent_id).toBe('string');
  });

  it('a failed read is an error state, not an empty list', async () => {
    transport.get.mockRejectedValue(httpError(500, 'INTERNAL'));
    renderWithClient(<ReservationsTable eventId={EVENT_ID} />);
    expect(await screen.findByText('Could not load')).toBeTruthy();
    expect(screen.queryByText('No registrations yet')).toBeNull();
  });
});
