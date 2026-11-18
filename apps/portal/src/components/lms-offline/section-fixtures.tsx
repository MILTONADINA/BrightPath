/**
 * Shared helpers for the feature 69 portal tests (not a test file itself).
 */
import React from 'react';
import { act, render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';

export const ORG_ID = '00000000-0000-4000-8000-0000000000a1';
export const MATERIAL_ID = '00000000-0000-4000-8000-0000000000b2';
export const QUIZ_ID = '00000000-0000-4000-8000-0000000000c3';

/** An axios-shaped error carrying the canonical NestJS envelope. */
export function httpError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error('Request failed'), {
    isAxiosError: true,
    response: {
      status,
      data: {
        success: false,
        data: null,
        error: { code, message: 'SERVER-MESSAGE-MUST-NOT-RENDER', ...(details ? { details } : {}) },
      },
    },
  });
}

export function networkError() {
  return Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });
}

type QueryWrapper = ({ children }: { children: React.ReactNode }) => React.JSX.Element;

export function renderWithQuery(
  ui: React.ReactElement,
): RenderResult & { client: QueryClient; wrapper: QueryWrapper } {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper: QueryWrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const rendered = render(ui, { wrapper });
  return { client, wrapper, ...rendered };
}

/** Drive navigator.onLine and fire the matching window event. */
export function setOnline(online: boolean, fire = true) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online);
  if (fire) {
    act(() => {
      window.dispatchEvent(new Event(online ? 'online' : 'offline'));
    });
  }
}
