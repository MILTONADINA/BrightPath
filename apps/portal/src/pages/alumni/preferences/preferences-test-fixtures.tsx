/**
 * Shared fixtures for the feature-47 Communication preferences behaviour
 * specs (FR-006, FR-007, US-47.3, US-47.4). Each spec mocks
 * `@/lib/api/backendApi` itself (vi.mock is hoisted per file).
 */
import { render, screen, fireEvent, within, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

export function wrap(ui: ReactNode): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function apiError(status: number, code: string) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: code } } },
  });
}

/** A raw Nest ConflictException body (top-level code), as replayOrRefuse throws. */
export function rawConflict() {
  return Object.assign(new Error('conflict'), {
    response: {
      status: 409,
      data: { statusCode: 409, code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', message: 'x' },
    },
  });
}

/** No response at all: the request may or may not have committed. */
export function noResponse() {
  return Object.assign(new Error('Network Error'), { request: {} });
}

export function card(purpose: string) {
  return within(screen.getByTestId(`pref-${purpose}`));
}

export function choose(purpose: string, opts: { channel?: string; max?: string; period?: string }) {
  const c = card(purpose);
  if (opts.channel !== undefined) fireEvent.change(c.getByLabelText('Channel'), { target: { value: opts.channel } });
  if (opts.max !== undefined) fireEvent.change(c.getByLabelText(/At most/), { target: { value: opts.max } });
  if (opts.period !== undefined) fireEvent.change(c.getByLabelText('Per'), { target: { value: opts.period } });
}

export function consentResult(
  purpose: string,
  channel: string,
  opts: { withdrawn?: boolean; max?: number; period?: string; queued?: number; replayed?: boolean } = {},
) {
  return {
    data: {
      consent: {
        id: 'c-1',
        purpose,
        channel,
        max_per_period: opts.max ?? 1,
        period: opts.period ?? 'MONTH',
        receipt_id: 'r-1',
        granted_at: '2026-11-12T08:00:00.000Z',
        withdrawn_at: opts.withdrawn ? '2026-11-12T08:00:00.000Z' : null,
      },
      queued_affected: opts.queued ?? 0,
      replayed: opts.replayed ?? false,
    },
  };
}

export function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}
