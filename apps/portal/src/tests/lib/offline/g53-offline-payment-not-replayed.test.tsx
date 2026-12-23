/**
 * PREFLIGHT G5.3 / BP-PORTAL-OFFLINE-BOUNDARY-AC-001: a portal write "cannot
 * replay a general mutation after reconnect", and a provider effect is never
 * blindly replayed. TanStack Query's default mutation mode pauses a save made
 * offline and sends it when the browser reports a connection again.
 *
 * Real M-Pesa dialog, hook, app query client and API client. Fakes: the network
 * adapter, the signed-in user, the permission check and the audit writer.
 *
 * Not covered: a production-build browser run (service worker and Cache Storage
 * purge) and the native app.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'actor-1', tenant_id: 'tenant-1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn(async () => undefined),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn(async () => undefined) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { MpesaPaymentDialog } from '@/components/fees/MpesaPaymentDialog';
import { backendApi } from '@/lib/api/backend-api-client';
import { queryClient } from '@/lib/queryClient';
import { clearCsrfProof, setCsrfProof } from '@/lib/web-session/csrf-proof';

const PATH = '/finance/mpesa/initiate';
const originalAdapter: AxiosAdapter | undefined = backendApi.defaults.adapter as AxiosAdapter;

let online = true;
/** Every payment request handed to the network, with the link state at that moment. */
let sent: Array<{ url: string; online: boolean }> = [];

const network: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  if (config.method === 'post') sent.push({ url: config.url ?? '', online });
  if (!online) throw new AxiosError('Network Error', 'ERR_NETWORK', config);
  return {
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
    data: { success: true, data: { paymentId: 'payment-1', status: 'pending' } },
    config,
  };
};

function setLink(up: boolean) {
  online = up;
  act(() => {
    window.dispatchEvent(new Event(up ? 'online' : 'offline'));
  });
}

beforeEach(() => {
  online = true;
  sent = [];
  backendApi.defaults.adapter = network;
  setCsrfProof('c'.repeat(43));
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  setLink(true);
  queryClient.clear();
  clearCsrfProof();
  backendApi.defaults.adapter = originalAdapter;
});

describe('G5.3 the portal does not replay a write made offline', () => {
  it('G5.3 BP-PORTAL-OFFLINE-BOUNDARY-001 a payment started offline is tried once, reported, and never sent when the connection returns', async () => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <MpesaPaymentDialog
            open
            onOpenChange={vi.fn()}
            invoice={{ id: '11111111-1111-4111-8111-111111111111', currency: 'KES' }}
            balance="1500.00"
          />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByTestId('phone-number-input'), {
      target: { value: '0712345678' },
    });

    setLink(false);
    fireEvent.click(screen.getByRole('button', { name: /pay|send|initiate/i }));
    // Give a send or a pause time to happen before the link comes back.
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    const offlineAttempts = sent.filter((request) => !request.online);

    setLink(true);
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));

    expect(sent.filter((request) => request.online)).toEqual([]);
    expect(offlineAttempts).toEqual([{ url: PATH, online: false }]);
    // The failed attempt is shown to the payer, not held silently.
    await waitFor(() =>
      expect(
        screen.getAllByRole('alert').some((alert) => /network|connection/i.test(alert.textContent ?? '')),
      ).toBe(true),
    );
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain('712345678');
  });
});
