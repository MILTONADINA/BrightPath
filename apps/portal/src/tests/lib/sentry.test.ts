/**
 * Tests for lib/sentry.ts
 *
 * sentry.ts runs Sentry.init() at module load time when PROD=true and DSN is set.
 * We mock @sentry/react and verify the module exports the Sentry namespace.
 */

import { describe, it, expect, vi, beforeAll } from 'vitest';

const mockInit = vi.fn();
const mockBrowserTracingIntegration = vi.fn(() => ({ name: 'BrowserTracing' }));
const mockReplayIntegration = vi.fn(() => ({ name: 'Replay' }));

vi.mock('@sentry/react', () => ({
  init: (...args: unknown[]) => mockInit(...args),
  browserTracingIntegration: (...args: unknown[]) => mockBrowserTracingIntegration(...args),
  replayIntegration: (...args: unknown[]) => mockReplayIntegration(...args),
}));

describe('sentry module', () => {
  it('exports the Sentry namespace', async () => {
    const { Sentry } = await import('@/lib/sentry');
    expect(Sentry).toBeDefined();
    expect(typeof Sentry).toBe('object');
  });

  it('does not call Sentry.init in test/dev environment', async () => {
    // import.meta.env.PROD is false in Vitest
    await import('@/lib/sentry');
    expect(mockInit).not.toHaveBeenCalled();
  });

  it('exports Sentry.init as a function', async () => {
    const { Sentry } = await import('@/lib/sentry');
    expect(typeof Sentry.init).toBe('function');
  });

  it('exports Sentry.browserTracingIntegration', async () => {
    const { Sentry } = await import('@/lib/sentry');
    expect(typeof Sentry.browserTracingIntegration).toBe('function');
  });

  it('exports Sentry.replayIntegration', async () => {
    const { Sentry } = await import('@/lib/sentry');
    expect(typeof Sentry.replayIntegration).toBe('function');
  });
});
