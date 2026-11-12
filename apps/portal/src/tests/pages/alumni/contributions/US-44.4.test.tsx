/**
 * US-44.4 - In-kind value and tax treatment need their own authority (portal).
 * Spec: features/feature-44-alumni-contribution-model.md, Gherkin US-44.4
 * (AC BP-BLUEPRINT-0699-AC-001): acceptance cites the approved valuation
 * policy version, is absent without one, has no tax control, is
 * compare-and-swap (409 shows both versions in a live region), completion
 * needs its own evidence reference, and a correction is append-only.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AcceptContributionDialog } from '@/pages/alumni/contributions/AcceptContributionDialog';
import { CustodyActionDialog } from '@/pages/alumni/contributions/CustodyActionDialog';
import {
  POLICY_ID,
  RELATIONSHIP_ID,
  httpError,
  lostResponse,
  makeDetail,
  makeItem,
  renderWithQuery,
} from './contribution-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const offer = makeItem({ id: 'cccccccc-0000-4000-8000-000000000001', family: 'in_kind', state: 'OFFERED' });
const acceptedVersion = {
  version_no: 1,
  valuation_policy_version_id: POLICY_ID,
  custody_outcome: 'pending',
  accepted_at: '2026-04-10T06:15:00.000Z',
  corrects_version_no: null,
};
const handlers = { onClose: vi.fn(), onDone: vi.fn() };

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  handlers.onClose.mockReset();
  handlers.onDone.mockReset();
});

function renderAccept() {
  return renderWithQuery(<AcceptContributionDialog open item={offer} alumniName="Amina Otieno" {...handlers} />);
}

describe('US-44.4 in-kind acceptance under the valuation policy', () => {
  it('shows the approved valuation policy version and has no value or tax control', async () => {
    api.get.mockResolvedValue({ data: makeDetail({ id: offer.id }) });
    renderAccept();
    expect(await screen.findByTestId('valuation-policy-version')).toHaveTextContent(POLICY_ID);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByLabelText(/tax|deductible|receipt|value|amount/i)).toBeNull();
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Accept goods' })).toBeInTheDocument();
  });

  it('has no Accept action and explains why when no policy is approved', async () => {
    api.get.mockResolvedValue({ data: makeDetail({ id: offer.id, approved_valuation_policy_version_id: null }) });
    renderAccept();
    expect(await screen.findByTestId('accept-unavailable-no-policy')).toHaveTextContent(/no approved valuation policy/);
    expect(screen.queryByRole('button', { name: 'Accept goods' })).toBeNull();
  });

  it('sends the relationship version and expected_version with an intent', async () => {
    api.get.mockResolvedValue({ data: makeDetail({ id: offer.id }) });
    api.post.mockResolvedValue({ data: { id: offer.id, acceptance_version: 1, state: 'ACCEPTED' } });
    renderAccept();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept goods' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/alumni/contributions/${offer.id}/accept`);
    expect(body).toEqual({ relationship_version_id: RELATIONSHIP_ID, expected_version: 0, intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows both versions in an assertive live region on a 409 conflict', async () => {
    api.get
      .mockResolvedValueOnce({ data: makeDetail({ id: offer.id }) })
      .mockResolvedValue({ data: makeDetail({ id: offer.id, state: 'ACCEPTED', acceptance_versions: [acceptedVersion] }) });
    api.post.mockRejectedValue(httpError(409, 'contribution_version_conflict'));
    renderAccept();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept goods' }));
    const banner = await screen.findByTestId('contribution-conflict');
    expect(banner).toHaveAttribute('aria-live', 'assertive');
    expect(banner).toHaveTextContent('Your version: Offered, version 0');
    await waitFor(() => expect(banner).toHaveTextContent('Current version: Accepted, version 1'));
  });

  it('offers only a status check after a lost response, replaying the same intent', async () => {
    api.get.mockResolvedValue({ data: makeDetail({ id: offer.id }) });
    api.post.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: { id: offer.id, state: 'ACCEPTED' } });
    renderAccept();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept goods' }));
    expect(await screen.findByTestId('contribution-indeterminate')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept goods' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1]).toEqual(api.post.mock.calls[0][1]);
    await waitFor(() => expect(handlers.onDone).toHaveBeenCalledTimes(1));
  });

  it('requires an evidence reference and custody outcome to confirm custody', async () => {
    const accepted = makeItem({ id: offer.id, state: 'ACCEPTED' });
    api.get.mockResolvedValue({ data: makeDetail({ id: offer.id, state: 'ACCEPTED', acceptance_versions: [acceptedVersion] }) });
    api.post.mockResolvedValue({ data: {} });
    renderWithQuery(<CustodyActionDialog open mode="complete" item={accepted} alumniName="Amina Otieno" {...handlers} />);
    const confirm = await screen.findByRole('button', { name: 'Confirm custody' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Evidence reference/), { target: { value: 'Store receipt GRN-17' } });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Partially received'));
    fireEvent.click(confirm);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe(`/alumni/contributions/${offer.id}/complete`);
    expect(body).toMatchObject({ evidence_reference: 'Store receipt GRN-17', custody_outcome: 'partially_received', expected_version: 1 });
  });

  it('appends a correction with the actual custody outcome and keeps the original', async () => {
    const confirmed = makeItem({ id: offer.id, state: 'CUSTODY_CONFIRMED' });
    api.get.mockResolvedValue({ data: makeDetail({ id: offer.id, state: 'CUSTODY_CONFIRMED', acceptance_versions: [acceptedVersion] }) });
    api.post.mockResolvedValue({ data: {} });
    renderWithQuery(<CustodyActionDialog open mode="correct" item={confirmed} alumniName="Amina Otieno" {...handlers} />);
    expect(await screen.findByText(/The original acceptance and who made it are kept/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Reason for the correction/), { target: { value: 'Two laptops missing' } });
    fireEvent.click(screen.getByLabelText('Not received'));
    fireEvent.click(screen.getByRole('button', { name: 'Append correction' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe(`/alumni/contributions/${offer.id}/corrections`);
    expect(body).toMatchObject({ reason: 'Two laptops missing', custody_outcome: 'not_received', expected_version: 1 });
  });
});
