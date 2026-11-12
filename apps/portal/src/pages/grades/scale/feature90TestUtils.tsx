/**
 * Test-only helpers for the feature 90 portal screens: a fresh React Query
 * client per render (no retries) and an axios error carrying the backend error
 * envelope `{ success: false, error: { code, message } }`.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import type { ScaleDraft } from './scaleIntervals';

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function apiError(status: number, code: string, message: string): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError(message, String(status), config, {}, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: { success: false, data: null, error: { code, message } },
  });
}

export function networkError(): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Network Error', 'ERR_NETWORK', config, {});
}

/** Whole-integer percentage bands, inclusive at both ends: 0-49 F, 50-69 P, 70-100 D. */
export function wholeIntegerDraft(overrides: Partial<ScaleDraft> = {}): ScaleDraft {
  return {
    input_unit: 'percent',
    resolution_places: 0,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: [
      { label: 'F', lower: '0', upper: '49', lower_inclusive: true, upper_inclusive: true, points: '0' },
      { label: 'P', lower: '50', upper: '69', lower_inclusive: true, upper_inclusive: true, points: '1' },
      { label: 'D', lower: '70', upper: '100', lower_inclusive: true, upper_inclusive: true, points: '2' },
    ],
    ...overrides,
  };
}

/** Half-open bands [0,50) [50,70) [70,100] that cover every fractional input. */
export function halfOpenDraft(overrides: Partial<ScaleDraft> = {}): ScaleDraft {
  return {
    input_unit: 'percent',
    resolution_places: 1,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: [
      { label: 'F', lower: '0', upper: '50', lower_inclusive: true, upper_inclusive: false, points: '0' },
      { label: 'P', lower: '50', upper: '70', lower_inclusive: true, upper_inclusive: false, points: '1' },
      { label: 'D', lower: '70', upper: '100', lower_inclusive: true, upper_inclusive: true, points: '2' },
    ],
    ...overrides,
  };
}
