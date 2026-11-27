/**
 * FR-018 (BP-BLUEPRINT-0588-001): official issuance follows requested -> source_frozen ->
 * generating -> verified -> issued; NestJS builds and signs the exact bytes, so the client
 * sends no document. Conflict, not-configured and readiness states are explicit.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { IssueTranscriptDialog } from './IssueTranscriptDialog';
import { apiError, ISSUANCE, QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

function renderDialog(onIssued = vi.fn()) {
  renderWithQuery(
    <IssueTranscriptDialog open requestId={QUEUE_ROW.id} disabled={false} onClose={vi.fn()} onIssued={onIssued} />,
  );
  return onIssued;
}

async function fillAndIssue() {
  await screen.findByLabelText(/Issuer identifier/);
  fireEvent.change(screen.getByLabelText(/Issuer identifier/), { target: { value: 'registry-office' } });
  fireEvent.click(screen.getByLabelText('Courses'));
  fireEvent.click(screen.getByLabelText('Cumulative GPA'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Issue' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Issue' }));
}

describe('FR-018 server-side issuance with a source-frozen preview', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockResolvedValue({ data: { status: 'ready' } });
  });

  it('sends only intent, issuer and fields, then shows the frozen source and state trail', async () => {
    api.post.mockResolvedValue({ data: ISSUANCE });
    const onIssued = renderDialog();
    await fillAndIssue();
    await waitFor(() => expect(onIssued).toHaveBeenCalledWith(ISSUANCE));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/grades/transcript-requests/${QUEUE_ROW.id}/issue`);
    expect(Object.keys(body).sort()).toEqual(['intent_id', 'issuer_id', 'requested_fields']);
    expect(body.requested_fields).toEqual(['courses', 'cumulative_gpa']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const preview = await screen.findByTestId('issuance-source-preview');
    for (const step of ['Requested', 'Source frozen', 'Generating', 'Verified', 'Issued']) {
      expect(preview).toHaveTextContent(step);
    }
    expect(preview).toHaveTextContent('sha256:source');
    expect(preview).toHaveTextContent('sha256:artifact');
    expect(preview).toHaveTextContent('ed25519, key v3');
  });

  it('shows the concurrent-issuance conflict with a reload action', async () => {
    api.post.mockRejectedValue(apiError(409, 'TRANSCRIPT.ISSUANCE.CONCURRENT'));
    renderDialog();
    await fillAndIssue();
    const state = await screen.findByTestId('transcript-state-conflict');
    expect(state).toHaveTextContent('Reload');
  });

  it('shows not configured for an unconfigured signer', async () => {
    api.post.mockRejectedValue(apiError(503, 'TRANSCRIPT.SIGNER.UNCONFIGURED'));
    renderDialog();
    await fillAndIssue();
    expect(await screen.findByTestId('transcript-state-not_configured')).toHaveTextContent(
      'no transcript signer is set up',
    );
  });

  it('disables Issue and names the missing authorities when readiness is not configured', async () => {
    api.get.mockResolvedValue({
      data: { status: 'not_configured', operation: 'official_transcript', missing: ['issuer_schema'] },
    });
    renderDialog();
    expect(await screen.findByTestId('transcript-issue-not-configured')).toHaveTextContent('issuer_schema');
    fireEvent.change(screen.getByLabelText(/Issuer identifier/), { target: { value: 'registry-office' } });
    fireEvent.click(screen.getByLabelText('Courses'));
    expect(screen.getByRole('button', { name: 'Issue' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
