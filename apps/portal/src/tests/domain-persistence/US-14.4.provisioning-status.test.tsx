/**
 * US-14.4 (BP-TENANT-PROVISION-001): provisioning status screen. The intent
 * state chip has text, Retry resends the same intent, the form has no role or
 * owner principal field, the committed tenant shows its owner as invited and
 * not yet accepted (OWNER-INVITE-001), and the empty, denied and offline
 * states are shown.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
const network = vi.hoisted(() => ({ isOnline: true }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: network.isOnline }) }));

import { ProvisioningStatusPanel } from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPanel';

const pending = {
  tenant_id: null,
  organization_ids: [],
  state: 'PENDING',
  recovery_hint: 'Retry the same intent_id to resume the same provisioning.',
};

function fillForm() {
  fireEvent.change(screen.getByLabelText(/Owner work email/), { target: { value: 'principal@example-hill.example' } });
  fireEvent.change(screen.getByLabelText(/Country code/), { target: { value: 'ke' } });
  fireEvent.change(screen.getByLabelText(/Institution type/), { target: { value: 'secondary_school' } });
  fireEvent.change(screen.getByLabelText(/School name/), { target: { value: 'Example Hill School' } });
  fireEvent.click(screen.getByLabelText(/accepted the legal terms/));
}

describe('US-14.4 provisioning status', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockReset();
    network.isOnline = true;
  });

  it('shows the empty state and has no role, owner or subject field', () => {
    render(<ProvisioningStatusPanel />);
    expect(screen.getByText(/No provisioning request is selected/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).toBeNull();
    expect(screen.queryByLabelText(/^owner$/i)).toBeNull();
    expect(screen.queryByLabelText(/subject/i)).toBeNull();
  });

  it('shows the PENDING chip with text and the recovery hint, and Retry resends the same intent', async () => {
    api.post.mockResolvedValue({ data: pending });
    render(<ProvisioningStatusPanel />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    expect(await screen.findByText('Pending')).toBeInTheDocument();
    expect(screen.getByText(/it will not create a second school/)).toBeInTheDocument();
    expect(screen.getByText(pending.recovery_hint)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.post.mock.calls;
    expect(second[1].intent_id).toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(first[1].country_code).toBe('KE');
    expect(first[1].topology).toBe('STANDALONE');
  });

  it('keeps the same intent after a lost response and offers a retry, never success', async () => {
    api.post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: pending });
    render(<ProvisioningStatusPanel />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/Not confirmed/)).toBeInTheDocument();
    expect(screen.queryByText('Committed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('BP-TENANT-PROVISION-001: a committed tenant shows the owner as invited, not yet accepted, from the server answer', async () => {
    api.post.mockResolvedValue({
      data: {
        tenant_id: '0a000000-0000-4000-8000-00000000000a',
        organization_ids: ['1a000000-0000-4000-8000-00000000001a'],
        state: 'COMMITTED',
        recovery_hint: null,
        owner_state: 'INVITED_NOT_ACCEPTED',
        owner_invitation_expires_at: '2026-12-01T12:00:00.000Z',
      },
    });
    render(<ProvisioningStatusPanel />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/Owner invited, not yet accepted/)).toBeInTheDocument();
    expect(screen.getByText('Invitation expires: 2026-12-01T12:00:00.000Z')).toBeInTheDocument();
    expect(api.post.mock.calls[0][1].owner_contact_email).toBe('principal@example-hill.example');
    expect(screen.queryByText(/has access/)).toBeNull();
  });

  it('an owner state the server did not send is never shown', async () => {
    api.post.mockResolvedValue({
      data: { tenant_id: 't', organization_ids: ['o'], state: 'COMMITTED', recovery_hint: null, owner_state: 'MADE_UP' },
    });
    render(<ProvisioningStatusPanel />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Committed')).toBeInTheDocument();
    expect(screen.queryByText(/Owner invited/)).toBeNull();
    expect(screen.queryByText(/accepted the invitation/)).toBeNull();
  });

  it('looks up a reference and shows FAILED with a text label', async () => {
    api.get.mockResolvedValue({
      data: { ...pending, state: 'FAILED', recovery_hint: 'Retry the same intent_id; no partial tenant was kept.' },
    });
    render(<ProvisioningStatusPanel />);
    fireEvent.change(screen.getByLabelText(/Request reference/), {
      target: { value: '7f0f4d8e-1c2b-4a5d-9e6f-0a1b2c3d4e5f' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('Failed')).toBeInTheDocument();
    expect(screen.getByText(/Enter the request details again/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
  });

  it('shows the denied state when the server refuses the capability', async () => {
    api.get.mockRejectedValue({ response: { status: 403, data: { error: { code: 'AUTH.ROLE.INSUFFICIENT' } } } });
    render(<ProvisioningStatusPanel />);
    fireEvent.change(screen.getByLabelText(/Request reference/), {
      target: { value: '7f0f4d8e-1c2b-4a5d-9e6f-0a1b2c3d4e5f' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('You do not have access to this page.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send request' })).toBeNull();
  });

  it('shows Online required and sends nothing while offline', () => {
    network.isOnline = false;
    render(<ProvisioningStatusPanel />);
    expect(screen.getByText('Online required')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
