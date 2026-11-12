/**
 * FR-016 (BP-BLUEPRINT-0587-001): the requester selects purpose, recipient and type; the
 * server checks disclosure for that exact pair; a recipient substitution re-authorizes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { DisclosureSelectionDialog } from './DisclosureSelectionDialog';
import { recipientChanged } from './transcript-labels';
import { apiError, QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

const PREVIOUS = {
  id: 's1',
  request_id: QUEUE_ROW.id,
  purpose_code: 'transfer',
  recipient_id: 'uni-a',
  transcript_type: 'official' as const,
  selected_at: '2026-06-01T00:00:00.000Z',
};

function renderDialog(previous: typeof PREVIOUS | null, onSelected = vi.fn()) {
  renderWithQuery(
    <DisclosureSelectionDialog
      open
      requestId={QUEUE_ROW.id}
      previous={previous}
      disabled={false}
      onClose={vi.fn()}
      onSelected={onSelected}
    />,
  );
  return onSelected;
}

describe('FR-016 purpose, recipient and type selection', () => {
  beforeEach(() => {
    api.post.mockReset();
  });

  it('preselects no transcript type and says the purpose alone allows no sharing', () => {
    renderDialog(null);
    expect(screen.getByText(/Choosing a purpose does not by itself allow sharing/)).toBeInTheDocument();
    expect(screen.getByLabelText('Official')).not.toBeChecked();
    expect(screen.getByLabelText('Unofficial')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Check disclosure and select' })).toBeDisabled();
  });

  it('treats a substituted recipient as a new selection that must be re-authorized', async () => {
    api.post.mockResolvedValue({ data: { ...PREVIOUS, id: 's2', recipient_id: 'uni-b' } });
    const onSelected = renderDialog(PREVIOUS);
    fireEvent.change(screen.getByLabelText(/Recipient identifier/), { target: { value: 'uni-b' } });
    expect(screen.getByTestId('transcript-recipient-reauthorize')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Re-authorize for new recipient' }));
    await waitFor(() => expect(onSelected).toHaveBeenCalled());
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/grades/transcript-requests/${QUEUE_ROW.id}/selection`);
    expect(body).toMatchObject({ purpose_code: 'transfer', recipient_id: 'uni-b', transcript_type: 'official' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(recipientChanged('uni-a', 'uni-b')).toBe(true);
    expect(recipientChanged('uni-a', 'uni-a')).toBe(false);
    expect(recipientChanged(null, 'uni-a')).toBe(false);
  });

  it('shows the server refusal when no grant covers the exact purpose and recipient', async () => {
    api.post.mockRejectedValue(apiError(403, 'DISCLOSURE.NOT_AUTHORIZED'));
    renderDialog(PREVIOUS);
    fireEvent.click(screen.getByRole('button', { name: 'Check disclosure and select' }));
    expect(await screen.findByTestId('transcript-state-denied')).toHaveTextContent(
      'Disclosure to this recipient for this purpose is not authorized',
    );
  });
});
