/**
 * Feature 38 row US-38.3 (BP-TRANSPORT-ASSIGN-001). D4 anchor: the officer's
 * trip-seat assignment sends an intent id, shows a lost capacity race and a
 * missing guardian custody/consent as explicit refusals from the error code
 * (never success), reveals no other learner in a refusal, and never shows more
 * assigned seats than the vehicle has.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/api/students/core', () => ({
  fetchStudentsBasicList: vi.fn(async () => [
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', admission_number: 'ADM-1', full_name: 'Amina Wanjiru' },
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', admission_number: 'ADM-2', full_name: 'Kofi Mensah' },
  ]),
}));

import { AssignLearnerDialog } from './custody/AssignLearnerDialog';
import { seatsText } from './custody/seats-text';

const TRIP = '22222222-2222-4222-8222-222222222222';
const VEHICLE = '33333333-3333-4333-8333-333333333333';
const AMINA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const KOFI = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const UUID = /^[0-9a-f-]{36}$/;

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function manifest(total: number) {
  return {
    data: {
      tripId: TRIP, tripDate: '2026-11-12', learners: [],
      counts: { total, assigned: total, boarded: 0, alighted: 0, uncertain: 0 },
      progressText: `0 of ${total} learners recorded`, physicalHeadcountRequired: true,
      headcountPrompt: 'Check the children on board yourself.', overCapacity: total > 1,
    },
  };
}

function routeGets(manifestTotals: number[]) {
  let call = 0;
  api.get.mockImplementation(async (path: string) => {
    if (path === '/transport/trips/today') {
      return { data: [{ id: TRIP, tenant_id: 't1', vehicle_id: VEHICLE, trip_date: '2026-11-12', departure_time: '06:40', purpose: 'Morning run', status: 'scheduled', created_at: '', updated_at: '' }] };
    }
    if (path === `/transport/vehicles/${VEHICLE}`) {
      return { data: { id: VEHICLE, tenant_id: 't1', registration_number: 'KAA 123A', type: 'bus', capacity: 1, status: 'available', created_at: '', updated_at: '' } };
    }
    if (path === `/transport/trips/${TRIP}/manifest`) {
      const total = manifestTotals[Math.min(call, manifestTotals.length - 1)];
      call += 1;
      return manifest(total);
    }
    throw new Error(`unexpected GET ${path}`);
  });
}

async function fillAndSubmit(studentId: string, consent: string) {
  fireEvent.change(screen.getByLabelText('Learner'), { target: { value: studentId } });
  fireEvent.change(screen.getByLabelText('Consent reference'), { target: { value: consent } });
  fireEvent.click(screen.getByRole('button', { name: 'Assign seat' }));
}

describe('BPA-TRANSPORT D4', () => {
  beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });

  it('BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent', async () => {
    // Over-count on the second read: the seat display must still clamp to capacity.
    routeGets([0, 2]);
    api.post
      .mockResolvedValueOnce({ data: { assignment: { id: 'seat-1', tripId: TRIP, studentId: AMINA, status: 'assigned' }, replayed: false } })
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'TRANSPORT.CAPACITY.EXCEEDED' } } } })
      .mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'TRANSPORT.CONSENT.REQUIRED' } } } });
    wrap(<AssignLearnerDialog open onClose={() => {}} />);

    await screen.findByRole('option', { name: /Morning run/ });
    fireEvent.change(screen.getByLabelText('Trip'), { target: { value: TRIP } });
    await screen.findByText('0 of 1 seats assigned');

    // One assignment wins the last seat.
    await screen.findByRole('option', { name: /Amina Wanjiru/ });
    await fillAndSubmit(AMINA, 'CONSENT-1');
    await screen.findByTestId('assignment-confirmed');
    await screen.findByText('1 of 1 seats assigned');
    expect(screen.queryByText(/2 of 1/)).toBeNull();

    // The racing one gets a 409 domain conflict, shown as a refusal, not success.
    await fillAndSubmit(KOFI, 'CONSENT-2');
    const refusal = await screen.findByTestId('assignment-refusal');
    expect(refusal.textContent).toContain('Not assigned');
    expect(refusal.textContent).toContain('no free seat');
    expect(refusal.textContent).not.toContain('Amina');
    expect(refusal.textContent).not.toContain('ADM-1');
    expect(screen.queryByTestId('assignment-confirmed')).toBeNull();

    // A learner whose guardian custody or consent is missing is refused.
    fireEvent.change(screen.getByLabelText('Consent reference'), { target: { value: 'CONSENT-3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign seat' }));
    await waitFor(() => expect(screen.getByTestId('assignment-refusal').textContent).toContain('custody or transport consent'));
    expect(screen.getByTestId('assignment-refusal').textContent).not.toContain('Amina');

    expect(api.post).toHaveBeenCalledTimes(3);
    const bodies = api.post.mock.calls.map(([path, body]) => { expect(path).toBe('/transport/assignments'); return body; });
    expect(bodies[0]).toMatchObject({ studentId: AMINA, tripId: TRIP, consentRef: 'CONSENT-1' });
    expect(bodies[1]).toMatchObject({ studentId: KOFI, tripId: TRIP, consentRef: 'CONSENT-2' });
    for (const body of bodies) expect(body.intentId).toMatch(UUID);
    expect(new Set(bodies.map((b) => b.intentId)).size).toBe(3);
  });
});

describe('US-38.3 assignment display and outage', () => {
  beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });

  it('never shows more assigned seats than the vehicle capacity', () => {
    expect(seatsText(5, 3)).toBe('3 of 3 seats assigned');
    expect(seatsText(undefined, 3)).toBe('0 of 3 seats assigned');
    expect(seatsText(2, undefined)).toBeNull();
  });

  it('shows the manual procedure, never success, and reuses the intent id when the answer is unconfirmed', async () => {
    routeGets([0]);
    api.post
      .mockRejectedValueOnce({ response: { status: 503, data: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } } } })
      .mockRejectedValueOnce({ request: {} });
    wrap(<AssignLearnerDialog open onClose={() => {}} />);
    await screen.findByRole('option', { name: /Morning run/ });
    fireEvent.change(screen.getByLabelText('Trip'), { target: { value: TRIP } });
    await screen.findByRole('option', { name: /Kofi Mensah/ });
    await fillAndSubmit(KOFI, 'CONSENT-9');
    await screen.findByTestId('transport-manual-procedure');
    expect(screen.queryByTestId('assignment-confirmed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Assign seat' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[0][1].intentId).toBe(api.post.mock.calls[1][1].intentId);
  });
});
