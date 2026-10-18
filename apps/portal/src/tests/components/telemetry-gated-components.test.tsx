/**
 * INV-SEC-032 — the components that load the Sentry module (cookie consent and
 * the two error boundaries) consult the telemetry gate first. Consent narrows
 * telemetry; it never widens it, and an error boundary must not even download
 * the SDK while the decision is pending.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, configure } from '@testing-library/react';

// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const decisionState = vi.hoisted(() => ({
  current: { status: 'PENDING' } as { status: string; permitted?: string[] },
}));
const sentry = vi.hoisted(() => ({
  initSentry: vi.fn().mockResolvedValue(undefined),
  captureSentryException: vi.fn(),
}));

vi.mock('@/lib/telemetry/telemetry-decision', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/telemetry/telemetry-decision')>();
  return {
    ...actual,
    get TELEMETRY_DECISION() {
      return decisionState.current;
    },
  };
});
vi.mock('@/lib/monitoring/sentry', () => sentry);
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { CookieConsent } from '@/components/gdpr/CookieConsent';
import { LauncherErrorBoundary } from '@/components/LauncherErrorBoundary';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';

const originalLocation = window.location;

function setHostname(hostname: string) {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...originalLocation, hostname, href: `https://${hostname}/`, assign: vi.fn(), reload: vi.fn() },
  });
}

function permit(permitted: string[] | null, flag?: string) {
  decisionState.current =
    permitted === null ? { status: 'PENDING' } : { status: 'DECIDED', permitted };
  vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', flag);
}

const Boom = () => {
  throw new Error('render failure');
};

// React re-reports a render error that an error boundary catches as a window
// error; stop jsdom printing it, the boundary under test handles it.
const swallow = (event: ErrorEvent) => event.preventDefault();

beforeEach(() => {
  sentry.initSentry.mockClear();
  sentry.captureSentryException.mockClear();
  decisionState.current = { status: 'PENDING' };
  localStorage.clear();
  setHostname('portal.example.test');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  window.addEventListener('error', swallow);
});

afterEach(() => {
  window.removeEventListener('error', swallow);
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('cookie consent', () => {
  async function acceptAll() {
    vi.stubEnv('PROD', true);
    render(<CookieConsent />);
    fireEvent.click(await screen.findByRole('button', { name: 'Accept All' }, { timeout: 3000 }));
    await act(async () => undefined);
  }

  it('does not load or start Sentry after consent while the decision is pending', async () => {
    permit(null, 'true');
    await acceptAll();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sentry.initSentry).not.toHaveBeenCalled();
  });

  it('does not start Sentry after consent when the build has not enabled it', async () => {
    permit(['sentry'], undefined);
    await acceptAll();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sentry.initSentry).not.toHaveBeenCalled();
  });

  it('starts Sentry after consent when the decision permits it and the build enables it', async () => {
    permit(['sentry'], 'true');
    await acceptAll();
    await waitFor(() => expect(sentry.initSentry).toHaveBeenCalledTimes(1));
  });
});

describe('the shared error boundary', () => {
  it('does not load the Sentry module while the decision is pending', async () => {
    permit(null, 'true');
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sentry.captureSentryException).not.toHaveBeenCalled();
  });

  it('reports the render failure when the decision permits Sentry and the build enables it', async () => {
    permit(['sentry'], 'true');
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    await waitFor(() => expect(sentry.captureSentryException).toHaveBeenCalledTimes(1));
    expect(sentry.captureSentryException.mock.calls[0][0]).toMatchObject({ message: 'render failure' });
  });
});

describe('the launcher error boundary', () => {
  it('does not load the Sentry module while the decision is pending, even with a DSN', async () => {
    permit(null, 'true');
    vi.stubEnv('VITE_SENTRY_DSN', 'https://abc@o1.ingest.sentry.io/1');
    render(
      <LauncherErrorBoundary>
        <Boom />
      </LauncherErrorBoundary>,
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sentry.captureSentryException).not.toHaveBeenCalled();
  });

  it('does not report without a DSN even when permitted', async () => {
    permit(['sentry'], 'true');
    vi.stubEnv('VITE_SENTRY_DSN', '');
    render(
      <LauncherErrorBoundary>
        <Boom />
      </LauncherErrorBoundary>,
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sentry.captureSentryException).not.toHaveBeenCalled();
  });

  it('reports the failure when permitted, enabled and configured', async () => {
    permit(['sentry'], 'true');
    vi.stubEnv('VITE_SENTRY_DSN', 'https://abc@o1.ingest.sentry.io/1');
    render(
      <LauncherErrorBoundary>
        <Boom />
      </LauncherErrorBoundary>,
    );
    await waitFor(() => expect(sentry.captureSentryException).toHaveBeenCalledTimes(1));
  });
});
