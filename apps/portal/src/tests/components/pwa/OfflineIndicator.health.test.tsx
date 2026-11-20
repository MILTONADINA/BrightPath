import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OfflineIndicator } from '@/components/pwa/OfflineIndicator';
import { useBackendVersion } from '@/hooks/queries/useBackendHealth';
import { performanceMonitor } from '@/lib/monitoring/performanceMonitor';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/monitoring/errorReporting', () => ({
  errorReporter: { reportError: vi.fn().mockResolvedValue(undefined) },
}));
vi.hoisted(() => {
  vi.stubEnv('VITE_API_URL', 'https://other-backend.invalid/api/v1');
});

let client: QueryClient;
const healthy = { status: 'ok', timestamp: '2026-11-19T00:00:00Z' };

function mount() {
  return render(
    <QueryClientProvider client={client}><OfflineIndicator /></QueryClientProvider>,
  );
}

async function settled() {
  await waitFor(() => expect(client.getQueryState(['backend-health'])?.fetchStatus).toBe('idle'));
}

beforeEach(() => {
  performanceMonitor.stopMonitoring();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});

afterEach(() => {
  cleanup();
  client.clear();
  performanceMonitor.stopMonitoring();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('header backend connectivity with the real health hook', () => {
  it('checks the same-origin backend even when a legacy API URL is configured', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url !== '/api/v1/health') throw new TypeError('Wrong backend');
      return new Response(JSON.stringify({ success: true, data: healthy }));
    }));
    mount();
    await settled();
    expect(screen.queryByText('Backend Offline')).toBeNull();
    expect(client.getQueryData(['backend-health'])).toEqual(healthy);
  });

  it('asks the same-origin backend for its version even when a legacy API URL is configured', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ version: '1.2.3' })));
    vi.stubGlobal('fetch', fetchMock);
    function Probe() { useBackendVersion(); return null; }
    render(<QueryClientProvider client={client}><Probe /></QueryClientProvider>);
    await waitFor(() => expect(client.getQueryData(['backend-version'])).toEqual({ version: '1.2.3' }));
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/v1/version']);
  });

  it('preserves the native fetch receiver when monitoring is enabled', async () => {
    vi.stubGlobal('fetch', function (this: unknown) {
      if (this !== window) throw new TypeError('Illegal invocation');
      return Promise.resolve(new Response(JSON.stringify({ success: true, data: healthy })));
    });
    performanceMonitor.startMonitoring();
    mount();
    await settled();
    expect(screen.queryByText('Backend Offline')).toBeNull();
    expect(client.getQueryData(['backend-health'])).toEqual(healthy);
  });

  it.each(['http', 'network'] as const)('shows a failed %s probe and clears it after recovery', async (failure) => {
    vi.stubGlobal('fetch', failure === 'http'
      ? vi.fn().mockResolvedValue(new Response('', { status: 503 }))
      : vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    mount();
    expect(await screen.findByText('Backend Offline')).toBeInTheDocument();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(healthy))));
    await act(async () => { await client.invalidateQueries({ queryKey: ['backend-health'] }); });
    await waitFor(() => expect(screen.queryByText('Backend Offline')).toBeNull());
  });

  it('does not report an outage before the first probe completes', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    mount();
    expect(screen.queryByText('Backend Offline')).toBeNull();
  });

  it('shows Offline when the browser loses connectivity despite a successful probe', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(healthy))));
    mount();
    await settled();
    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByText('Offline')).toBeInTheDocument();
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(screen.queryByText('Offline')).toBeNull();
  });
});
