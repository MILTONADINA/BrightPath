/**
 * US-04.5 (with US-04.4 capacity): Capacity and offers screen.
 * BP-ADMISSION-OFFER-ISSUE-AC-001, BP-OFFER-RESPOND-AC-001, BP-BLUEPRINT-0198-R01-AC-001.
 * A decision or notice alone shows no enrolment; supersession history, the
 * school-local deadline with timezone, reservation and response states are shown;
 * every mutation sends one stable intent as Idempotency-Key and intent_id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import CapacityAndOffers from '@/pages/admissions/CapacityAndOffers';
import {
  APP_ID, DECISION_ID, OFFER_ID, ORG, apiError, lostResponse, offer, postCall, readModel, renderAt,
} from './admissions-test-utils';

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

const show = () =>
  renderAt(`/admissions/applications/${APP_ID}/offers`, '/admissions/applications/:id/offers', <CapacityAndOffers />);

describe('US-04.5 Capacity and offers screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('reads the application read model scoped to the caller school', async () => {
    mockGet.mockResolvedValue({ data: readModel() });
    show();
    await screen.findByText(/No offer has been issued/);
    expect(mockGet).toHaveBeenCalledWith(`/admissions/applications/${APP_ID}`, { params: { organization_id: ORG } });
  });

  it('shows "Pending, not admitted" for an indeterminate state', async () => {
    mockGet.mockResolvedValue({ data: readModel({ display_state: 'PENDING_NOT_ADMITTED' }) });
    show();
    expect(await screen.findByTestId('admissions-pending-not-admitted')).toHaveTextContent('Pending, not admitted');
  });

  it('shows an issued offer as not enrolled, with the school-local deadline and its timezone', async () => {
    mockGet.mockResolvedValue({
      data: readModel({ current_offer: offer(), offer_history: [offer()], school_timezone: 'Africa/Nairobi' }),
    });
    show();
    expect(await screen.findByText('Offered. Not enrolled. Enrolment is a separate step.')).toBeInTheDocument();
    expect(screen.getByTestId('admissions-local-deadline')).toHaveTextContent('2026-12-15');
    expect(screen.getByTestId('admissions-local-deadline')).toHaveTextContent('Africa/Nairobi');
  });

  it('says so when the server returns no school timezone instead of guessing one', async () => {
    mockGet.mockResolvedValue({ data: readModel({ current_offer: offer(), offer_history: [offer()] }) });
    show();
    expect(await screen.findByTestId('admissions-local-deadline')).toHaveTextContent(
      'School timezone not returned by the server',
    );
  });

  it('lists the supersession history', async () => {
    const old = offer({ id: '99999999-9999-4999-8999-999999999999', offer_version: 1, offer_state: 'SUPERSEDED', superseded_at: '2026-11-03T08:00:00.000Z' });
    mockGet.mockResolvedValue({ data: readModel({ current_offer: offer(), offer_history: [offer(), old] }) });
    show();
    const table = await screen.findByRole('table', { name: /offer history/i });
    expect(within(table).getByText('SUPERSEDED')).toBeInTheDocument();
    const superseded = within(table).getAllByText(/^Superseded /).map((el) => el.textContent ?? '');
    expect(superseded.some((text) => text.includes('2026'))).toBe(true);
    expect(within(table).getByText('Current')).toBeInTheDocument();
  });

  it.each([
    ['RESERVED', /Reserved \(place held\)/],
    ['RELEASED', /Released \(place returned\)/],
    ['EXPIRED', /Expired \(place returned\)/],
  ])('shows reservation state %s in text', async (state, label) => {
    mockGet.mockResolvedValue({
      data: readModel({
        current_offer: offer(),
        offer_history: [offer()],
        capacity_reservation: { id: 'r1', offer_id: OFFER_ID, state, expires_at: '2026-12-15T20:59:59.000Z', released_at: null },
      }),
    });
    show();
    expect(await screen.findByTestId('admissions-reservation-state')).toHaveTextContent(label);
  });

  it('shows the recorded response status', async () => {
    mockGet.mockResolvedValue({
      data: readModel({
        current_offer: offer(), offer_history: [offer()],
        offer_response: { id: 'x', offer_id: OFFER_ID, offer_version: 2, response: 'DECLINED', capacity_outcome: 'RELEASED', created_at: '2026-11-04T08:00:00.000Z' },
      }),
    });
    show();
    expect(await screen.findByTestId('admissions-response-status')).toHaveTextContent('DECLINED to offer version 2');
  });

  it('issues an offer with one intent, the read base version and a school-local date', async () => {
    mockGet.mockResolvedValue({ data: readModel() });
    mockPost.mockResolvedValue({ data: offer({ offer_version: 1 }) });
    show();
    fireEvent.change(await screen.findByLabelText(/Offer terms version/), { target: { value: 'T-2026' } });
    fireEvent.change(screen.getByLabelText(/School-local deadline/), { target: { value: '2026-12-15' } });
    fireEvent.change(screen.getByLabelText(/Offer expires at/), { target: { value: '2026-12-15T23:59' } });
    fireEvent.click(screen.getByRole('button', { name: 'Issue offer' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/admissions/decisions/${DECISION_ID}/offers`);
    expect(body).toMatchObject({ organization_id: ORG, terms_version: 'T-2026', local_deadline: '2026-12-15', base_offer_version: 0 });
    expect(typeof body.intent_id).toBe('string');
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(new Date(String(body.expires_at)).toISOString()).toBe(body.expires_at);
  });

  it('retries a lost offer response with the same intent and body', async () => {
    mockGet.mockResolvedValue({ data: readModel() });
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: offer({ offer_version: 1 }) });
    show();
    fireEvent.change(await screen.findByLabelText(/Offer terms version/), { target: { value: 'T-2026' } });
    fireEvent.change(screen.getByLabelText(/School-local deadline/), { target: { value: '2026-12-15' } });
    fireEvent.change(screen.getByLabelText(/Offer expires at/), { target: { value: '2026-12-15T23:59' } });
    fireEvent.click(screen.getByRole('button', { name: 'Issue offer' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry the same request' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postCall(mockPost, 1).body).toEqual(postCall(mockPost, 0).body);
    expect(postCall(mockPost, 1).headers['Idempotency-Key']).toBe(postCall(mockPost, 0).headers['Idempotency-Key']);
  });

  it('offers no issue form without an ADMIT decision', async () => {
    mockGet.mockResolvedValue({ data: readModel({ decision: { id: DECISION_ID, outcome: 'REJECT', decision_version: 1, notice_state: 'SENT', created_at: '' } }) });
    show();
    expect(await screen.findByText(/only after an ADMIT decision/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Issue offer' })).not.toBeInTheDocument();
  });

  it('reserves capacity and shows CAPACITY_EXHAUSTED truthfully', async () => {
    mockGet.mockResolvedValue({ data: readModel({ current_offer: offer(), offer_history: [offer()] }) });
    mockPost.mockRejectedValueOnce(apiError(409, 'ADMISSIONS.CAPACITY.EXHAUSTED'));
    show();
    fireEvent.change(await screen.findByLabelText(/Programme ID/), { target: { value: '12121212-1212-4121-8121-121212121212' } });
    fireEvent.change(screen.getByLabelText(/Admission period ID/), { target: { value: '13131313-1313-4131-8131-131313131313' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    expect(await screen.findByText('No place is left for this programme and period.')).toBeInTheDocument();
    expect(postCall(mockPost).path).toBe(`/admissions/offers/${OFFER_ID}/capacity-reservations`);
  });

  it('records a staff response bound to the offer version and shows an authority refusal', async () => {
    mockGet.mockResolvedValue({ data: readModel({ current_offer: offer(), offer_history: [offer()] }) });
    mockPost.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'));
    show();
    fireEvent.click(await screen.findByLabelText('Accepted (not enrolment)'));
    fireEvent.click(screen.getByRole('button', { name: 'Record response' }));
    expect(await screen.findByText('You are not authorized to record this response for the applicant.')).toBeInTheDocument();
    const { path, body } = postCall(mockPost);
    expect(path).toBe(`/admissions/offers/${OFFER_ID}/response`);
    expect(body).toMatchObject({ response: 'ACCEPTED', offer_version: 2, organization_id: ORG });
  });

  it('renders the denied state when the operation is disabled', async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
  });
});
