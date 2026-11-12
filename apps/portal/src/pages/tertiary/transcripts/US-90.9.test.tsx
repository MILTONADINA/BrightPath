/**
 * US-90.9 (BP-BLUEPRINT-0587-AC-001): choose scholarship as purpose then swap the
 * recipient: disclosure is re-authorized for the new recipient; delivery is recorded as
 * delivery only, with no acceptance claim.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ hasAnyRole: () => true }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import TranscriptRequests from '../TranscriptRequests';
import { QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

function selectionFor(recipient: string, id: string) {
  return {
    id,
    request_id: QUEUE_ROW.id,
    purpose_code: 'scholarship',
    recipient_id: recipient,
    transcript_type: 'official',
    selected_at: '2026-06-01T00:00:00.000Z',
  };
}

async function submitSelection(recipient: string, button: string) {
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Purpose code/), { target: { value: 'scholarship' } });
  fireEvent.change(within(dialog).getByLabelText(/Recipient identifier/), { target: { value: recipient } });
  fireEvent.click(within(dialog).getByLabelText('Official'));
  fireEvent.click(within(dialog).getByRole('button', { name: button }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('US-90.9 purpose and recipient are re-authorized rather than assumed', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/university/registrar/transcripts' ? [QUEUE_ROW] : null }),
    );
  });

  it('re-authorizes a swapped recipient and records the delivery as delivery only', async () => {
    api.post.mockImplementation((url: string, body: { recipient_id: string; delivered_at?: string }) => {
      if (url.endsWith('/selection')) {
        return Promise.resolve({ data: selectionFor(body.recipient_id, `sel-${body.recipient_id}`) });
      }
      return Promise.resolve({
        data: {
          id: 'd1',
          request_id: QUEUE_ROW.id,
          purpose_code: 'scholarship',
          recipient_id: body.recipient_id,
          delivered_at: body.delivered_at,
          claim: 'delivery_only',
          outcome_status: 'not_evidenced',
        },
      });
    });
    renderWithQuery(<TranscriptRequests />);

    fireEvent.click(await screen.findByRole('button', { name: 'Select purpose and recipient' }));
    await submitSelection('fund-a', 'Check disclosure and select');
    expect(screen.getByTestId('transcript-recipient')).toHaveTextContent('Recipient: fund-a');

    fireEvent.click(screen.getByRole('button', { name: 'Change purpose or recipient' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Recipient identifier/), { target: { value: 'fund-b' } });
    expect(within(dialog).getByTestId('transcript-recipient-reauthorize')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Re-authorize for new recipient' }));
    await waitFor(() => expect(screen.getByTestId('transcript-recipient')).toHaveTextContent('Recipient: fund-b'));

    const selections = api.post.mock.calls.filter(([url]) => String(url).endsWith('/selection'));
    expect(selections).toHaveLength(2);
    expect(selections[1][1]).toMatchObject({ purpose_code: 'scholarship', recipient_id: 'fund-b' });
    expect(selections[1][1].intent_id).not.toBe(selections[0][1].intent_id);

    fireEvent.click(screen.getByRole('button', { name: 'Record delivery' }));
    const delivery = await screen.findByRole('dialog');
    fireEvent.change(within(delivery).getByLabelText(/Delivered at/), { target: { value: '2026-06-02T12:00' } });
    fireEvent.click(within(delivery).getByRole('button', { name: 'Record delivery' }));
    const claim = await screen.findByTestId('transcript-delivery-claim');
    expect(claim).toHaveTextContent('Delivered to fund-b');
    expect(claim).toHaveTextContent('This records delivery only.');
    expect(claim).toHaveTextContent('No acceptance or reliance by the recipient is claimed.');
  });

  it('shows the empty state when there are no transcript requests', async () => {
    api.get.mockResolvedValue({ data: [] });
    renderWithQuery(<TranscriptRequests />);
    expect(await screen.findByText('No transcript requests')).toBeInTheDocument();
  });
});
