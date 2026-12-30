/** The journey sees the wire envelope; the screen sees the shared transport's data. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createAuthenticatedApiClient } from '@brightpath/shared/api';

const transport = vi.hoisted(() => ({ client: null as ReturnType<typeof createAuthenticatedApiClient> | null }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: Parameters<ReturnType<typeof createAuthenticatedApiClient>['post']>) => {
      if (!transport.client) throw new Error('Test transport not initialized');
      return transport.client.post(...args);
    },
    get: (...args: Parameters<ReturnType<typeof createAuthenticatedApiClient>['get']>) => {
      if (!transport.client) throw new Error('Test transport not initialized');
      return transport.client.get(...args);
    },
  },
}));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));

import { ProvisioningStatusPanel } from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPanel';

const result = {
  tenant_id: '5e1f0001-0000-4000-8000-000000000001',
  organization_ids: ['5e1f0002-0000-4000-8000-000000000001'],
  state: 'COMMITTED',
  recovery_hint: null,
  owner_state: 'INVITED_NOT_ACCEPTED',
  owner_invitation_expires_at: '2026-12-04T02:01:03.322Z',
};

describe('list A provisioning wire envelope', () => {
  it('unwraps the 201 envelope once and shows the committed invitation on send and status read', async () => {
    const requests: string[] = [];
    transport.client = createAuthenticatedApiClient({
      baseURL: '/api/v1',
      timeout: 1000,
      cookieSession: { getCsrfToken: async () => null, refreshSession: async () => false },
    });
    transport.client.defaults.adapter = async (config) => {
      requests.push(`${config.method} ${config.url}`);
      return {
        config,
        status: config.method === 'post' ? 201 : 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        data: { success: true, data: result, message: 'Created successfully', meta: { timestamp: '2026-12-01T02:01:03.377Z' } },
      };
    };
    render(<ProvisioningStatusPanel />);
    fireEvent.change(screen.getByLabelText(/Owner work email/), { target: { value: 'synthetic.owner@example.org' } });
    fireEvent.change(screen.getByLabelText(/Country code/), { target: { value: 'KE' } });
    fireEvent.change(screen.getByLabelText(/Institution type/), { target: { value: 'secondary_school' } });
    fireEvent.change(screen.getByLabelText(/School name/), { target: { value: 'Synthetic school' } });
    fireEvent.click(screen.getByLabelText(/accepted the legal terms/));
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/^Setup is confirmed\./)).toBeInTheDocument();
    expect(screen.getByText(/^Owner invited, not yet accepted\./)).toBeInTheDocument();
    expect(screen.getByText(`Tenant: ${result.tenant_id}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check status' }));
    expect(await screen.findByText(/^Setup is confirmed\./)).toBeInTheDocument();
    expect(screen.getByText(/^Owner invited, not yet accepted\./)).toBeInTheDocument();
    expect(requests).toHaveLength(2);
    expect(requests[0]).toBe('post /platform/tenants/provision');
    expect(requests[1]).toMatch(/^get \/platform\/tenants\/provision\/[0-9a-f-]{36}$/);
  });
});
