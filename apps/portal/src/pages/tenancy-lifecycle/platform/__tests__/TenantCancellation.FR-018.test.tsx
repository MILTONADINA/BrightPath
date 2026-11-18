/**
 * FR-018 (BP-TENANT-CANCEL-001): cancellation of service is distinct from
 * deletion. The copy never says delete/deleted, the request names the policy
 * version (periods come from policy, not the form), and the call is
 * idempotent with typed refusals that keep input.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => mockPost(...a) } }));

import TenantCancellationDialog, { CANCELLATION_CONSEQUENCE } from '../TenantCancellationDialog';
import { SUBSCRIPTION_ID, TENANT_ID, TENANT_NAME, refusal, renderWithClient } from './render-helpers';

function renderDialog(onDone = vi.fn()) {
  renderWithClient(
    <TenantCancellationDialog open tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={onDone} />,
  );
  return onDone;
}

function fill() {
  fireEvent.change(screen.getByLabelText(/Subscription id/), { target: { value: SUBSCRIPTION_ID } });
  fireEvent.change(screen.getByLabelText(/Approved cancellation policy version/), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Owner requested end of service' } });
  fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: TENANT_NAME } });
}

describe('FR-018 tenant cancellation dialog', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('is never worded as deletion', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent ?? '').not.toMatch(/delet/i);
    expect(CANCELLATION_CONSEQUENCE).not.toMatch(/delet/i);
    expect(screen.getByText(/data is kept/)).toBeInTheDocument();
  });

  it('cancels with the reviewed policy version and an idempotent intent', async () => {
    mockPost.mockResolvedValue({ data: { id: 'c1', state: 'scheduled', retained_paths: ['export'], billing_stop_state: 'pending' } });
    const onDone = renderDialog();
    const submit = screen.getByRole('button', { name: 'Cancel service' });
    expect(submit).toBeDisabled();
    fill();
    fireEvent.click(submit);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT_ID}/cancellations`);
    expect(body).toMatchObject({ subscription_id: SUBSCRIPTION_ID, policy_version: 2, reason: 'Owner requested end of service' });
    expect(body).not.toHaveProperty('notice_days');
    expect(typeof body.requested_effective_at).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows a policy refusal with a next step and keeps input', async () => {
    mockPost.mockRejectedValue(refusal('TENANT.CANCELLATION.POLICY_UNAVAILABLE'));
    renderDialog();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel service' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/nothing was cancelled/);
    expect(screen.getByLabelText(/Approved cancellation policy version/)).toHaveValue('2');
  });

  it('shows the neutral denied state', async () => {
    mockPost.mockRejectedValue(refusal('LIFECYCLE.OPERATION.NOT_GRANTED', 403));
    renderDialog();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel service' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This action is not available for your account.');
  });
});
