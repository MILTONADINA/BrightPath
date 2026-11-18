/**
 * US-46.5 — Check-in evidence is separate from registration
 * (BP-BLUEPRINT-0704-AC-001), portal half.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));

import { AlumniEventOperationsView } from '../AlumniEventOperationsView';
import {
  CHECKIN_ID,
  EVENT_ID,
  GUEST_ID,
  RES_ID,
  checkIn,
  httpError,
  operationsView,
  renderWithClient,
  reservation,
  routeGet,
  summary,
} from './alumni-ops-fixtures';

function serve() {
  transport.get.mockImplementation(
    routeGet({
      [`/alumni/events/${EVENT_ID}`]: summary(2),
      '/reservations': {
        items: [reservation('registered', { guests: [{ id: GUEST_ID, display_name: 'Ama Mensah', state: 'reserved' }] })],
        next_cursor: null,
      },
      '/operations-view': operationsView(),
    }),
  );
}

async function openTab(name: string) {
  fireEvent.click(await screen.findByRole('tab', { name }));
}

describe('US-46.5 check-in evidence is separate from registration', () => {
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
    serve();
  });

  it('registration implies no check-in or attendance: nothing is checked in or decided automatically', async () => {
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    await openTab('Check-in');
    const rows = await screen.findAllByTestId('alumni-checkin-participant');
    expect(rows).toHaveLength(2); // the alumnus and the reserved guest, individually
    rows.forEach((row) => expect(within(row).getByText('Not checked in')).toBeTruthy());

    await openTab('Attendance');
    const submit = await screen.findByRole('button', { name: 'Record attendance decision' });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    expect(transport.post).not.toHaveBeenCalled();
  });

  it('records evidence for the exact published version with one intent', async () => {
    transport.post.mockResolvedValue({ data: checkIn() });
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    await openTab('Check-in');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Record check-in' }))[0]);
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = transport.post.mock.calls[0];
    expect(url).toBe(`/alumni/events/${EVENT_ID}/check-ins`);
    expect(body).toMatchObject({ event_version: 2, reservation_id: RES_ID });
    expect(body.guest_id).toBeUndefined();
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Checked in at 2026-12-12T18:05/)).toBeTruthy();
  });

  it('a correction keeps the original evidence and links to it with a Corrected badge', async () => {
    transport.post
      .mockResolvedValueOnce({ data: checkIn() })
      .mockResolvedValueOnce({ data: checkIn({ check_in_id: 'corr-1', kind: 'CORRECTION', corrects_id: CHECKIN_ID }) });
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    await openTab('Check-in');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Record check-in' }))[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Correct evidence' }));
    const save = screen.getByRole('button', { name: 'Save correction' });
    expect((save as HTMLButtonElement).disabled).toBe(true); // reason is mandatory
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Wrong person scanned' } });
    fireEvent.click(save);
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(2));
    expect(transport.post.mock.calls[1][0]).toBe(`/alumni/check-ins/${CHECKIN_ID}/corrections`);
    expect(transport.post.mock.calls[1][1]).toMatchObject({ reason: 'Wrong person scanned' });
    expect(await screen.findByText('Corrected')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const link = screen.getByRole('link', { name: 'View original evidence' });
    expect(link.getAttribute('href')).toBe(`#alumni-evidence-${CHECKIN_ID}`);
    expect(document.getElementById(`alumni-evidence-${CHECKIN_ID}`)).not.toBeNull();
    expect(screen.getByText('Earlier evidence was corrected; not checked in')).toBeTruthy();
  });

  it('a stale event version shows both versions and offers a reload', async () => {
    transport.post.mockRejectedValue(httpError(409, 'ALUMNI.CHECKIN.VERSION_MISMATCH', { published_version: 3 }));
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    await openTab('Check-in');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Record check-in' }))[0]);
    expect(await screen.findByText('Your version: 2. Current version: 3.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('attendance is a separate reasoned CAS decision citing the evidence', async () => {
    transport.post
      .mockResolvedValueOnce({ data: checkIn() })
      .mockResolvedValueOnce({ data: { id: 'd1', decision: 'ATTENDED', reason: 'Seen at the door', version: 1, reservation_id: RES_ID, guest_id: null } })
      .mockRejectedValueOnce(httpError(409, 'ALUMNI.ATTENDANCE.VERSION_STALE', { reason: 'attendance_version_stale' }));
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    await openTab('Check-in');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Record check-in' }))[0]);
    await screen.findByText(/Checked in at/);

    await openTab('Attendance');
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: /^Alumnus/ }));
    expect(screen.getByTestId('alumni-attendance-evidence').textContent).toContain('Attendance: Undecided');
    fireEvent.click(screen.getByLabelText('Present'));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Seen at the door' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record attendance decision' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(2));
    const [url, body, config] = transport.post.mock.calls[1];
    expect(url).toBe(`/alumni/events/${EVENT_ID}/attendance-decisions`);
    expect(body).toMatchObject({
      reservation_id: RES_ID,
      decision: 'ATTENDED',
      reason: 'Seen at the door',
      expected_version: 0,
      evidence_check_in_id: CHECKIN_ID,
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Present \(version 1\)/)).toBeTruthy();

    // A second decision uses CAS version 1; a stale answer is a conflict, not a silent overwrite.
    fireEvent.click(screen.getByLabelText('Present'));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Confirmed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record attendance decision' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(3));
    expect(transport.post.mock.calls[2][1].expected_version).toBe(1);
    expect(await screen.findByText('Another attendance decision was recorded first.')).toBeTruthy();
  });

  it('an unpublished event offers no check-in', async () => {
    transport.get.mockImplementation(
      routeGet({
        [`/alumni/events/${EVENT_ID}`]: summary(null),
        '/reservations': { items: [reservation('registered')], next_cursor: null },
      }),
    );
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    await openTab('Check-in');
    expect(await screen.findByText('Check-in is unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Record check-in' })).toBeNull();
  });

  it('a release-disabled operation renders the denied state with no action', async () => {
    transport.get.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderWithClient(<AlumniEventOperationsView eventId={EVENT_ID} />);
    expect(await screen.findByText('Not available')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
