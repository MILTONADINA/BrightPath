/**
 * FR-011 (BP-TENANT-ARCHIVE-001): tenant lifecycle screen. Only transitions the
 * server publishes are shown; the confirmation restates that no data is
 * deleted; a server refusal is shown as a refusal and never as success.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
const network = vi.hoisted(() => ({ isOnline: true }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: network.isOnline }) }));
const published = vi.hoisted(() => ({ list: [] as string[] }));
vi.mock('@/lib/api/platform-tenant-lifecycle', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/platform-tenant-lifecycle')>(
    '@/lib/api/platform-tenant-lifecycle'
  );
  return { ...actual, publishedLifecycleTransitions: () => published.list };
});

import { TenantLifecyclePanel } from '@/pages/platform/tenant-lifecycle/TenantLifecyclePanel';

const TENANT = '3b9f5c1e-2d4a-4b6c-8e0f-1a2b3c4d5e6f';

describe('FR-011 tenant lifecycle', () => {
  beforeEach(() => {
    api.post.mockReset();
    network.isOnline = true;
    published.list = [];
  });

  it('shows no transition when the server publishes none (deny by default)', () => {
    render(<TenantLifecyclePanel initialTenantId={TENANT} />);
    expect(screen.getByText(/has not published a lifecycle state/)).toBeInTheDocument();
    expect(screen.getByText('No lifecycle transition is available for this tenant.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Archive tenant/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Restore tenant/ })).toBeNull();
  });

  it('restates that no data is deleted, labels the time zone and returns focus on cancel', async () => {
    published.list = ['ARCHIVE'];
    render(<TenantLifecyclePanel initialTenantId={TENANT} />);
    const trigger = screen.getByRole('button', { name: 'Archive tenant' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Archiving pauses access. No data is deleted, and it can be restored.');
    expect(screen.getByLabelText(/Effective time \(/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('shows the refusal and never success when the server denies the edge', async () => {
    published.list = ['ARCHIVE'];
    api.post.mockRejectedValue({
      response: { status: 409, data: { error: { code: 'TENANT.LIFECYCLE.EDGE_FORBIDDEN' } } },
    });
    render(<TenantLifecyclePanel initialTenantId={TENANT} />);
    fireEvent.click(screen.getByRole('button', { name: 'Archive tenant' }));
    fireEvent.change(await screen.findByLabelText(/^Reason/), { target: { value: 'Contract ended' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText(/This transition is not allowed from the current state/)).toBeInTheDocument();
    expect(screen.queryByText(/Tenant archived/)).toBeNull();
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT}/archive`);
    expect(body.effective_at).toMatch(/(Z|[+-]\d{2}:\d{2})$/);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows success only from the transition the server returned', async () => {
    published.list = ['RESTORE'];
    api.post.mockResolvedValue({
      data: {
        tenant_id: TENANT,
        version: 3,
        from_state: 'ARCHIVED',
        to_state: 'SUSPENDED',
        effective_at: '2026-11-12T08:00:00Z',
        recorded_at: '2026-11-12T08:00:01Z',
      },
    });
    render(<TenantLifecyclePanel initialTenantId={TENANT} />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore tenant' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('No data is deleted');
    expect(screen.queryByLabelText(/Effective time/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Renewed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Tenant restored. No data was deleted.')).toBeInTheDocument();
    expect(screen.getByText('State: SUSPENDED')).toBeInTheDocument();
    expect(api.post.mock.calls[0][0]).toBe(`/platform/tenants/${TENANT}/restore`);
  });

  it('shows the denied state when the capability is refused', async () => {
    published.list = ['RESTORE'];
    api.post.mockRejectedValue({ response: { status: 403, data: { error: { code: 'FORBIDDEN' } } } });
    render(<TenantLifecyclePanel initialTenantId={TENANT} />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore tenant' }));
    fireEvent.change(await screen.findByLabelText(/^Reason/), { target: { value: 'Renewed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('You do not have access to this page.')).toBeInTheDocument();
  });

  it('shows Online required and disables transitions while offline', () => {
    network.isOnline = false;
    published.list = ['ARCHIVE'];
    render(<TenantLifecyclePanel initialTenantId={TENANT} />);
    expect(screen.getByText('Online required')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archive tenant' })).toBeDisabled();
  });
});
