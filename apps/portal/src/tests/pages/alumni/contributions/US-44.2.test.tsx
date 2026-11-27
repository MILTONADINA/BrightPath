/**
 * US-44.2 - One scoped contribution family per record (portal).
 * Spec: features/feature-44-alumni-contribution-model.md, Gherkin US-44.2
 * (AC BP-BLUEPRINT-0696-AC-001): an ambiguous family (422
 * contribution_family_invalid) and a stale relationship (409
 * relationship_stale) are refused inline and nothing is written.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { OfferContributionDialog } from '@/pages/alumni/contributions/OfferContributionDialog';
import { ALUMNUS_ID, RELATIONSHIP_ID, httpError, renderWithQuery } from './contribution-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const env = vi.hoisted(() => ({ online: true }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => env.online }));

const onDone = vi.fn();
const onClose = vi.fn();

function renderDialog() {
  return renderWithQuery(
    <OfferContributionDialog
      open
      alumniId={ALUMNUS_ID}
      alumniName="Amina Otieno"
      relationshipVersionId={RELATIONSHIP_ID}
      onClose={onClose}
      onDone={onDone}
    />,
  );
}

function fillAndSubmit(familyLabel: 'Goods' | 'Service') {
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByLabelText(familyLabel));
  fireEvent.change(within(dialog).getByLabelText(/Description/), { target: { value: 'Ten laptops' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Record offer' }));
  return dialog;
}

beforeEach(() => {
  env.online = true;
  api.post.mockReset();
  onDone.mockReset();
  onClose.mockReset();
});

describe('US-44.2 one contribution family per record', () => {
  it('has exactly one family selector with goods and service only (finance is never offered)', () => {
    renderDialog();
    const group = screen.getByRole('radiogroup');
    const options = within(group).getAllByRole('radio');
    expect(options).toHaveLength(2);
    expect(within(group).queryByLabelText(/money|finance/i)).toBeNull();
  });

  it('sends exactly one family reference with the relationship version and an intent', async () => {
    api.post.mockResolvedValue({ data: { id: 'c1', state: 'OFFERED' } });
    renderDialog();
    fillAndSubmit('Goods');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/alumni/${ALUMNUS_ID}/contributions/offers`);
    expect(body.family).toBe('in_kind');
    expect(body.relationship_version_id).toBe(RELATIONSHIP_ID);
    expect(body.in_kind_aggregate_id).toEqual(expect.any(String));
    expect(body).not.toHaveProperty('engagement_aggregate_id');
    expect(body).not.toHaveProperty('finance_settlement_id');
    expect(body.intent_id).toEqual(expect.any(String));
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('shows the 422 ambiguous-family refusal inline and keeps the dialog open', async () => {
    api.post.mockRejectedValue(httpError(422, 'contribution_family_invalid'));
    renderDialog();
    const dialog = fillAndSubmit('Service');
    const alert = await within(dialog).findByTestId('contribution-failure-refused');
    expect(alert).toHaveTextContent('This record points to two kinds of contribution. Keep one and try again.');
    expect(alert).toHaveAttribute('data-code', 'contribution_family_invalid');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows the stale-relationship refusal inline and says nothing was saved', async () => {
    api.post.mockRejectedValue(httpError(409, 'relationship_stale'));
    renderDialog();
    const dialog = fillAndSubmit('Goods');
    const alert = await within(dialog).findByTestId('contribution-failure-refused');
    expect(alert).toHaveTextContent(/relationship has changed or was withdrawn/);
    expect(alert).toHaveTextContent(/Nothing was saved/);
    expect(within(dialog).queryByTestId('contribution-conflict')).toBeNull();
  });

  it('uses a fresh intent after a definite refusal (nothing was written)', async () => {
    api.post.mockRejectedValueOnce(httpError(409, 'relationship_stale')).mockResolvedValueOnce({ data: { id: 'c2' } });
    renderDialog();
    const dialog = fillAndSubmit('Goods');
    await within(dialog).findByTestId('contribution-failure-refused');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record offer' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).not.toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('sends nothing while offline and says connection needed', () => {
    env.online = false;
    renderDialog();
    expect(screen.getByTestId('contribution-offline')).toHaveTextContent(/Connection needed/);
    expect(screen.getByRole('button', { name: 'Record offer' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
