/**
 * Shared fixtures for the feature-92 placement detail row tests. Each row
 * test mocks `@/lib/backend-api` and routes GETs by URL through `routeGet`.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const PLACEMENT_ID = '11111111-1111-4111-8111-111111111111';

export function placementRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: PLACEMENT_ID,
    status: 'pending',
    company_name: 'Acme Works',
    start_date: '2026-01-05',
    end_date: '2026-12-20',
    placement_version: 1,
    under_review: false,
    site_partner_id: '22222222-2222-4222-8222-222222222222',
    requirement_version: 1,
    students: { id: 's1', first_name: 'Amina', last_name: 'Okafor' },
    attachment_logbooks: [],
    ...overrides,
  };
}

export function apiError(status: number, code?: string, details?: unknown) {
  return Object.assign(new Error(code ?? `HTTP ${status}`), {
    response: { status, data: { success: false, data: null, error: { code, message: 'refused', details } } },
  });
}

export function networkError() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export interface GetRoutes {
  placement?: unknown;
  requirements?: unknown | Error;
  results?: unknown;
  projection?: unknown;
}

/** Builds a mockGet implementation for the placement detail reads. */
export function routeGet(routes: GetRoutes) {
  return async (url: string) => {
    const reply = (value: unknown) => (value instanceof Error ? Promise.reject(value) : Promise.resolve({ data: value }));
    if (url.endsWith('/assessment-requirements')) return reply(routes.requirements ?? apiError(409, 'PLACEMENT.SCHEMA.UNCONFIGURED'));
    if (url.endsWith('/results/projection')) return reply(routes.projection ?? { state: 'none', result: null });
    if (url.endsWith('/results')) return reply(routes.results ?? { items: [], next_before_version: null });
    return reply(routes.placement ?? placementRecord());
  };
}

export function renderScreen(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}
