/**
 * US-04.3 (with US-04.2 review): Review and decision screen.
 * BP-ADMISSION-DECIDE-AC-001, BP-BLUEPRINT-0195-R02-AC-001, BP-BLUEPRINT-0196-R01-AC-001,
 * BP-BLUEPRINT-0199-R01-AC-001, BP-APPLICATION-REVIEW-AC-001.
 *
 * The screen shows the minimum decision packet only; the reviewer must answer
 * the conflict declaration explicitly; a decision needs at least one reason; a
 * score is labelled "evidence only" and is never sent as a decision basis; a
 * stale base (409 STALE_EVIDENCE / STALE_CAPACITY) blocks submit and asks for a
 * reload; a duplicate or shared contact is a warning with no merge control; a
 * disabled or out-of-scope operation renders the denied state. Every mutation
 * sends one stable intent as Idempotency-Key and intent_id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import ReviewAndDecision from '@/pages/admissions/ReviewAndDecision';
import { APP_ID, DECISION_ID, ORG, apiError, lostResponse, postCall, renderAt } from './admissions-test-utils';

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

function packet(overrides: Record<string, unknown> = {}) {
  return {
    application_id: APP_ID,
    organization_id: ORG,
    application_state: 'IN_REVIEW',
    application_version: 4,
    evidence_requests: [
      { id: 'e1', purpose: 'Prior school report', delivery_state: 'DELIVERED', created_at: '2026-11-01T08:00:00.000Z' },
    ],
    corrections: [
      { correction_version: 2, base_version: 3, correction_kind: 'CONTACT', created_at: '2026-11-02T08:00:00.000Z' },
    ],
    latest_review: null,
    evidence_changed_since_review: false,
    ...overrides,
  };
}

const decisionView = (overrides: Record<string, unknown> = {}) => ({
  id: DECISION_ID, application_id: APP_ID, outcome: 'ADMIT', decision_version: 1,
  notice_state: 'PENDING', created_at: '2026-11-03T08:00:00.000Z', ...overrides,
});

const show = () =>
  renderAt(`/admissions/applications/${APP_ID}/review`, '/admissions/applications/:id/review', <ReviewAndDecision />);

async function fillDecision(reason = 'Meets the published entry criteria') {
  fireEvent.click(await screen.findByLabelText('Admit (an offer is a separate step)'));
  fireEvent.change(screen.getByLabelText(/Reason 1/), { target: { value: reason } });
}

describe('BPA-ADMISSIONS D4 US-04.3 Review and decision screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('reads the review packet scoped to the caller school', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    show();
    await screen.findByText('Decision packet');
    expect(mockGet).toHaveBeenCalledWith(
      `/admissions/applications/${APP_ID}/review-packet`, { params: { organization_id: ORG } },
    );
  });

  it('shows the minimum decision packet only, never fields outside the allowlist', async () => {
    mockGet.mockResolvedValue({
      data: packet({
        applicant_full_name: 'Not-Allowlisted Applicant Name',
        evidence_bytes: 'BASE64-EVIDENCE-BYTES',
        guardian_phone: '+254700000000',
      }),
    });
    show();
    expect(await screen.findByText('Purpose: Prior school report')).toBeInTheDocument();
    expect(screen.getByText('Correction 2: CONTACT')).toBeInTheDocument();
    expect(screen.getByText('Current version: 4')).toBeInTheDocument();
    expect(screen.queryByText(/Not-Allowlisted Applicant Name/)).not.toBeInTheDocument();
    expect(screen.queryByText(/BASE64-EVIDENCE-BYTES/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\+254700000000/)).not.toBeInTheDocument();
  });

  it('warns when evidence changed after the last review', async () => {
    mockGet.mockResolvedValue({ data: packet({ evidence_changed_since_review: true }) });
    show();
    expect(await screen.findByText(/Evidence changed since review/)).toBeInTheDocument();
  });

  it('labels a server score "evidence only" and offers no score input', async () => {
    mockGet.mockResolvedValue({ data: packet({ score: 78 }) });
    show();
    const score = await screen.findByTestId('admissions-score');
    expect(score).toHaveTextContent('evidence only');
    expect(score).toHaveTextContent('78');
    expect(screen.queryByRole('textbox', { name: /score/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton', { name: /score/i })).not.toBeInTheDocument();
  });

  it('shows no score line when the server sends none', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    show();
    await screen.findByText('Decision packet');
    expect(screen.queryByTestId('admissions-score')).not.toBeInTheDocument();
  });

  it('shows a duplicate or shared-contact warning with no merge control', async () => {
    mockGet.mockResolvedValue({ data: packet({ duplicate_contact_warning: true }) });
    show();
    const warning = await screen.findByTestId('admissions-duplicate-warning');
    expect(warning).toHaveTextContent('Nothing is merged automatically');
    expect(screen.queryByRole('button', { name: /merge/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /merge/i })).not.toBeInTheDocument();
  });

  it('requires an explicit conflict declaration before any review is sent', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Record review' }));
    expect(await screen.findByText('Answer the conflict declaration.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('records a review with no conflict, bound to the packet versions and one intent', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    mockPost.mockResolvedValue({ data: { id: 'review-1' } });
    show();
    fireEvent.click(await screen.findByLabelText('I have no conflict with this applicant'));
    fireEvent.click(screen.getByLabelText('Ready for decision'));
    fireEvent.click(screen.getByRole('button', { name: 'Record review' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/admissions/applications/${APP_ID}/reviews`);
    expect(body).toMatchObject({
      organization_id: ORG,
      state: 'READY_FOR_DECISION',
      conflict_declaration: false,
      source_versions: { application_version: 4, correction_version: 2, evidence_request_count: 1 },
    });
    expect(typeof body.intent_id).toBe('string');
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Review recorded.')).toBeInTheDocument();
  });

  it('sends a declared conflict as declared and shows the refusal', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    mockPost.mockRejectedValueOnce(apiError(403, 'ADMISSIONS.REVIEW.CONFLICT_DECLARED'));
    show();
    fireEvent.click(await screen.findByLabelText('I have a conflict with this applicant'));
    fireEvent.click(screen.getByRole('button', { name: 'Record review' }));
    expect(await screen.findByText(/You declared a conflict, so you can't decide this application/)).toBeInTheDocument();
    expect(postCall(mockPost).body).toMatchObject({ conflict_declaration: true });
    expect(screen.queryByText('Review recorded.')).not.toBeInTheDocument();
  });

  it('requires at least one reason before a decision is sent', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    show();
    fireEvent.click(await screen.findByLabelText('Admit (an offer is a separate step)'));
    fireEvent.change(screen.getByLabelText(/Reason 1/), { target: { value: '    ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByText('Give at least one reason.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('requires an outcome before a decision is sent', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    show();
    fireEvent.change(await screen.findByLabelText(/Reason 1/), { target: { value: 'A reason' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    await screen.findByText('Decision packet');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('records a reasoned decision bound to the read version, with no score and one intent', async () => {
    mockGet.mockResolvedValue({ data: packet({ score: 91 }) });
    mockPost.mockResolvedValue({ data: decisionView() });
    show();
    await fillDecision('  Meets the published entry criteria  ');
    fireEvent.click(screen.getByRole('button', { name: 'Add another reason' }));
    fireEvent.change(screen.getByLabelText(/Reason 2/), { target: { value: 'Place available in the cohort' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/admissions/applications/${APP_ID}/decision`);
    expect(body).toMatchObject({
      organization_id: ORG,
      outcome: 'ADMIT',
      reasons: ['Meets the published entry criteria', 'Place available in the cohort'],
      base_versions: { application_version: 4 },
    });
    expect(body).not.toHaveProperty('score');
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(
      await screen.findByText('Decision 1 recorded: ADMIT. Not an offer and not enrolment.'),
    ).toBeInTheDocument();
  });

  it.each([
    ['STALE_EVIDENCE', /The evidence changed after your review/],
    ['ADMISSIONS.DECISION.STALE_EVIDENCE', /The evidence changed after your review/],
    ['STALE_CAPACITY', /This place was just taken/],
    ['ADMISSIONS.DECISION.STALE_CAPACITY', /This place was just taken/],
  ])('blocks submit on a stale base (409 %s) and asks for a reload', async (code, message) => {
    mockGet.mockResolvedValue({ data: packet() });
    mockPost.mockRejectedValueOnce(apiError(409, code));
    show();
    await fillDecision();
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    const stale = await screen.findByTestId('admissions-stale-base');
    expect(stale).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    expect(mockPost).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reload packet' }));
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('admissions-stale-base')).not.toBeInTheDocument());
  });

  it('retries a lost decision response with the same intent and body', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: decisionView() });
    show();
    await fillDecision();
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry the same request' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postCall(mockPost, 1).body).toEqual(postCall(mockPost, 0).body);
    expect(postCall(mockPost, 1).headers['Idempotency-Key']).toBe(postCall(mockPost, 0).headers['Idempotency-Key']);
  });

  it('keeps the decision and reports a failed notice truthfully', async () => {
    mockGet.mockResolvedValue({ data: packet() });
    mockPost.mockResolvedValue({ data: decisionView({ notice_state: 'FAILED' }) });
    show();
    await fillDecision();
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByText(/The decision is saved. We couldn't deliver the message/)).toBeInTheDocument();
    expect(screen.getByText('Decision 1 recorded: ADMIT. Not an offer and not enrolment.')).toBeInTheDocument();
  });

  it('renders the denied state with no review or decision controls when the operation is disabled', async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record review' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record decision' })).not.toBeInTheDocument();
  });

  it('renders the denied state for an out-of-scope caller', async () => {
    mockGet.mockRejectedValue(apiError(403, 'FORBIDDEN'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
  });
});
