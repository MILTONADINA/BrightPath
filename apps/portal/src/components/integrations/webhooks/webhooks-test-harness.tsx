/**
 * Shared vitest harness for the feature-76 webhooks view tests. Each test file
 * mocks `@/lib/api/backendApi` and `@/contexts/AuthContext` itself (vi.mock is
 * hoisted per file); this module only builds fixtures and the render wrapper.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

export const ORG_ID = '11111111-1111-4111-8111-111111111111';
export const SUB_ID = '22222222-2222-4222-8222-222222222222';
export const KEY_ID = '33333333-3333-4333-8333-333333333333';
export const SECRET = 'whsec_test_only_never_real_9f8e7d6c5b4a';

export function renderWithClient(ui: ReactElement): RenderResult & { client: QueryClient } {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

export function subscriptionView(overrides: Record<string, unknown> = {}) {
  return {
    id: SUB_ID,
    destination_host: 'hooks.example.org',
    events: ['attendance.marked'],
    status: 'ACTIVE',
    version: 3,
    verified_at: '2026-11-01T00:00:00.000Z',
    key_created_at: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

export function deliveryRow(overrides: Record<string, unknown> = {}) {
  return {
    delivery_id: '44444444-4444-4444-8444-444444444444',
    event_id: '55555555-5555-4555-8555-555555555555',
    event_type: 'attendance.marked',
    attempt: 2,
    status: 'FAILED',
    status_class: '5xx',
    indeterminate: false,
    latency_ms: 812,
    next_attempt_at: null,
    signing_key_id: KEY_ID,
    ...overrides,
  };
}

/** An axios error carrying the backend envelope and X-Request-Id header. */
export function envelopeError(status: number, code: string, requestId = 'req-abc-123') {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, {
    status,
    statusText: '',
    headers: { 'x-request-id': requestId },
    config,
    data: { success: false, data: null, error: { code, message: 'denied' } },
  });
}
