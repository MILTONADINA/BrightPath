/**
 * US-04.4: Reserve and release exact capacity (capacity and offers screen).
 * BP-ADMISSION-CAPACITY-RESERVE-AC-001.
 *
 * Reservation states reserved/released/expired are shown in text; an
 * indeterminate multi-step state reads "Pending, not admitted" and never as an
 * admission; the school timezone is shown, or a truthful "not returned"
 * message when the server sends none; a reservation is one intent whose
 * Idempotency-Key and body are reused on retry (useAdmissionsIntent), so a lost
 * response can never reserve the last place twice.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import CapacityAndOffers from '@/pages/admissions/CapacityAndOffers';
import { APP_ID, OFFER_ID, ORG, apiError, lostResponse, offer, postCall, readModel, renderAt } from './admissions-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
    user: { id: '66666666-6666-4666-8666-666666666666' },
  }),
}));

const PROGRAMME = '12121212-1212-4121-8121-121212121212';
const PERIOD = '13131313-1313-4131-8131-131313131313';
const OTHER_PERIOD = '14141414-1414-4141-8141-141414141414';

const show = () =>
  renderAt(`/admissions/applications/${APP_ID}/offers`, '/admissions/applications/:id/offers', <CapacityAndOffers />);

const withIssuedOffer = (overrides: Record<string, unknown> = {}) =>
  readModel({ current_offer: offer(), offer_history: [offer()], ...overrides });

const reservation = (state: string, overrides: Record<string, unknown> = {}) => ({
  id: 'r1', offer_id: OFFER_ID, state, expires_at: '2026-12-15T20:59:59.000Z', released_at: null, ...overrides,
});

async function fillReservation(period = PERIOD) {
  fireEvent.change(await screen.findByLabelText(/Programme ID/), { target: { value: PROGRAMME } });
  fireEvent.change(screen.getByLabelText(/Admission period ID/), { target: { value: period } });
}

describe('BPA-ADMISSIONS D4 US-04.4 Capacity screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it.each([
    ['RESERVED', /Reserved \(place held\), held until /],
    ['RELEASED', /Released \(place returned\)/],
    ['EXPIRED', /Expired \(place returned\)/],
  ])('shows reservation state %s in text, never as admission', async (state, label) => {
    mockGet.mockResolvedValue({ data: withIssuedOffer({ capacity_reservation: reservation(state) }) });
    show();
    const line = await screen.findByTestId('admissions-reservation-state');
    expect(line).toHaveTextContent(label);
    expect(line).not.toHaveTextContent(/admitted|enrolled/i);
    expect(screen.getByText('Offered. Not enrolled. Enrolment is a separate step.')).toBeInTheDocument();
  });

  it('shows when a released place was returned', async () => {
    mockGet.mockResolvedValue({
      data: withIssuedOffer({
        capacity_reservation: reservation('RELEASED', { released_at: '2026-11-05T08:00:00.000Z' }),
      }),
    });
    show();
    expect(await screen.findByTestId('admissions-reservation-state')).toHaveTextContent(/, released /);
  });

  it('shows "none" when no place is reserved', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    show();
    expect(await screen.findByTestId('admissions-reservation-state')).toHaveTextContent('Capacity reservation: none');
  });

  it('reads an indeterminate state as "Pending, not admitted"', async () => {
    mockGet.mockResolvedValue({
      data: withIssuedOffer({ display_state: 'PENDING_NOT_ADMITTED', capacity_reservation: reservation('RESERVED') }),
    });
    show();
    const pending = await screen.findByTestId('admissions-pending-not-admitted');
    expect(pending).toHaveTextContent('Pending, not admitted');
    expect(pending).toHaveTextContent('The outcome is not final yet.');
    expect(screen.queryByText(/Offer accepted/)).not.toBeInTheDocument();
  });

  it('shows the school timezone the server returned', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer({ school_timezone: 'Africa/Lagos' }) });
    show();
    const deadline = await screen.findByTestId('admissions-local-deadline');
    expect(deadline).toHaveTextContent('2026-12-15');
    expect(deadline).toHaveTextContent('school timezone Africa/Lagos');
  });

  it('says the school timezone was not returned instead of using the device timezone', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    show();
    expect(await screen.findByTestId('admissions-local-deadline')).toHaveTextContent(
      'School timezone not returned by the server',
    );
  });

  it('offers no reservation without a current issued offer', async () => {
    mockGet.mockResolvedValue({ data: readModel() });
    show();
    expect(await screen.findByText('Capacity can be reserved only for a current issued offer.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reserve place' })).not.toBeInTheDocument();
  });

  it('offers no second reservation while a place is already held for this offer', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer({ capacity_reservation: reservation('RESERVED') }) });
    show();
    expect(await screen.findByText('A place is already reserved for this offer.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reserve place' })).not.toBeInTheDocument();
  });

  it('allows a new reservation after the previous one expired', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer({ capacity_reservation: reservation('EXPIRED') }) });
    show();
    expect(await screen.findByRole('button', { name: 'Reserve place' })).toBeInTheDocument();
  });

  it('sends nothing when the programme or period identifier is not a UUID', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    show();
    fireEvent.change(await screen.findByLabelText(/Programme ID/), { target: { value: 'grade-1' } });
    fireEvent.change(screen.getByLabelText(/Admission period ID/), { target: { value: PERIOD } });
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await screen.findByTestId('admissions-reservation-state');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('reserves with one intent sent as Idempotency-Key and intent_id', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    mockPost.mockResolvedValue({ data: reservation('RESERVED') });
    show();
    await fillReservation();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/admissions/offers/${OFFER_ID}/capacity-reservations`);
    expect(body).toMatchObject({ organization_id: ORG, programme_id: PROGRAMME, period_id: PERIOD });
    expect(typeof body.intent_id).toBe('string');
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
  });

  it('reuses the same Idempotency-Key and body when a lost response is retried', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: reservation('RESERVED') });
    show();
    await fillReservation();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    expect(await screen.findByText(/Not confirmed\. We did not get an answer/)).toBeInTheDocument();
    // An unconfirmed reservation is never shown as a held place or an admission.
    expect(screen.queryByText(/^Place reserved/)).not.toBeInTheDocument();
    expect(screen.queryByText(/admitted/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry the same request' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postCall(mockPost, 1).body).toEqual(postCall(mockPost, 0).body);
    expect(postCall(mockPost, 1).headers['Idempotency-Key']).toBe(postCall(mockPost, 0).headers['Idempotency-Key']);
  });

  it('reuses the same key when the user submits the same reservation again after a lost response', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: reservation('RESERVED') });
    show();
    await fillReservation();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await screen.findByRole('button', { name: 'Retry the same request' });
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postCall(mockPost, 1).headers['Idempotency-Key']).toBe(postCall(mockPost, 0).headers['Idempotency-Key']);
  });

  it('refuses a different reservation while the previous one is unconfirmed', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    mockPost.mockRejectedValueOnce(lostResponse());
    show();
    await fillReservation();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await screen.findByRole('button', { name: 'Retry the same request' });
    fireEvent.change(screen.getByLabelText(/Admission period ID/), { target: { value: OTHER_PERIOD } });
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    expect(
      await screen.findByText('Retry or discard the unconfirmed request before starting a new one.'),
    ).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('starts a new intent only after the unconfirmed one is discarded', async () => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: reservation('RESERVED') });
    show();
    await fillReservation();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postCall(mockPost, 1).headers['Idempotency-Key']).not.toBe(postCall(mockPost, 0).headers['Idempotency-Key']);
  });

  it.each([
    ['ADMISSIONS.CAPACITY.EXHAUSTED', 'No place is left for this programme and period.'],
    ['ADMISSIONS.CAPACITY.NOT_CONFIGURED', 'Capacity is not configured for this programme and period.'],
    ['STALE_CAPACITY', /This place was just taken/],
  ])('shows the refusal %s truthfully and reserves nothing', async (code, message) => {
    mockGet.mockResolvedValue({ data: withIssuedOffer() });
    mockPost.mockRejectedValueOnce(apiError(409, code));
    show();
    await fillReservation();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/^Place reserved/)).not.toBeInTheDocument();
    expect(screen.getByTestId('admissions-reservation-state')).toHaveTextContent('Capacity reservation: none');
  });

  it('renders the denied state when the operation is disabled', async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reserve place' })).not.toBeInTheDocument();
  });
});
