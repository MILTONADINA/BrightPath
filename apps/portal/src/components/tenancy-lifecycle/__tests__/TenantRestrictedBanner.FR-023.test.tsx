/**
 * FR-023 (BP-TENANT-RESTRICT-001): a restricted tenant sees one clear banner
 * with the retained export and support paths; the banner is driven by the
 * canonical TENANT.RESTRICTED code (not the HTTP status) and never says
 * "deleted".
 */
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { interceptors: { response: { use: vi.fn(() => 1), eject: vi.fn() } } },
}));

import {
  RETAINED_EXPORT_PATH,
  RETAINED_SUPPORT_PATH,
  TENANT_RESTRICTED_BANNER_TEXT,
  TenantRestrictedBanner,
} from '../TenantRestrictedBanner';
import {
  isTenantRestrictedError,
  resetTenantRestrictionSignal,
  type ResponseInterceptorHost,
} from '../tenant-restriction-signal';

type Rejected = (error: unknown) => unknown;

function fakeClient() {
  let onRejected: Rejected = (e) => Promise.reject(e);
  const client: ResponseInterceptorHost = {
    interceptors: {
      response: {
        use: (_ok: unknown, rejected: Rejected) => {
          onRejected = rejected;
          return 7;
        },
        eject: vi.fn(),
      },
    },
  };
  return { client, reject: (error: unknown) => onRejected(error) };
}

const envelope = (code: string, status = 403) => ({
  response: { status, data: { success: false, error: { code, details: { boundary: 'restriction' } } } },
});

const renderBanner = (props: Parameters<typeof TenantRestrictedBanner>[0]) =>
  render(
    <MemoryRouter>
      <TenantRestrictedBanner {...props} />
    </MemoryRouter>,
  );

describe('FR-023 TenantRestrictedBanner', () => {
  afterEach(() => resetTenantRestrictionSignal());

  it('renders nothing for an unrestricted tenant', () => {
    const { client } = fakeClient();
    renderBanner({ client });
    expect(screen.queryByTestId('tenant-restricted-banner')).toBeNull();
  });

  it('appears once on a TENANT.RESTRICTED answer and re-throws the error', async () => {
    const { client, reject } = fakeClient();
    renderBanner({ client });
    const error = envelope('TENANT.RESTRICTED');
    await act(async () => {
      await expect(reject(error)).rejects.toBe(error);
    });
    expect(screen.getAllByTestId('tenant-restricted-banner')).toHaveLength(1);
    expect(screen.getByText(new RegExp(TENANT_RESTRICTED_BANNER_TEXT))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Export your data' })).toHaveAttribute('href', RETAINED_EXPORT_PATH);
    expect(screen.getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', RETAINED_SUPPORT_PATH);
    expect(screen.queryByText(/deleted/i)).toBeNull();
  });

  it('discriminates by code, not by HTTP status', async () => {
    const { client, reject } = fakeClient();
    renderBanner({ client });
    await act(async () => {
      await expect(reject(envelope('FORBIDDEN'))).rejects.toBeDefined();
      await expect(reject(envelope('TENANT.SERVICE.CANCELLED'))).rejects.toBeDefined();
    });
    expect(screen.queryByTestId('tenant-restricted-banner')).toBeNull();
    expect(isTenantRestrictedError(envelope('TENANT.RESTRICTED', 409))).toBe(true);
    expect(isTenantRestrictedError({ response: { status: 403, data: { code: 'TENANT.RESTRICTED' } } })).toBe(false);
  });

  it.each(['restricted', 'suspended', 'RESTRICTED'])('shows for tenant status %s', (tenantStatus) => {
    const { client } = fakeClient();
    renderBanner({ client, tenantStatus });
    expect(screen.getByTestId('tenant-restricted-banner')).toBeInTheDocument();
  });

  it('does not show for an active tenant status', () => {
    const { client } = fakeClient();
    renderBanner({ client, tenantStatus: 'active' });
    expect(screen.queryByTestId('tenant-restricted-banner')).toBeNull();
  });

  it('uninstalls its observer on unmount', () => {
    const { client } = fakeClient();
    const view = renderBanner({ client });
    view.unmount();
    expect(client.interceptors.response.eject).toHaveBeenCalledWith(7);
  });
});
