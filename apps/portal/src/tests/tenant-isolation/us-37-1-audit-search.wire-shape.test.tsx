import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

/**
 * Staging record 2026-11-29, F1 (BP-AUDIT-SEARCH-001): GET /audit/search answered 200 and the "Audit facts" table never
 * appeared. This test renders the real screen over the real shared API client; only the transport underneath is fake,
 * and it returns the body the backend really sends: the global ResponseInterceptor envelope
 * { success, data, meta } around the handler's own { data, meta } page
 * (backend/src/audit/dto/tenant-isolation-audit-search.dto.ts: TenantIsolationAuditSearchResponseDto). The screen must
 * show the table for that body; an empty page must show the empty state, never a table.
 */
const requests: string[] = [];
let answer: unknown;

const transport: AxiosAdapter = (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
  requests.push(`${String(config.method).toUpperCase()} ${String(config.url)}`);
  return Promise.resolve({
    data: answer,
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    config,
  });
};

vi.mock('@/lib/api/backend-api-client', async () => {
  const { createAuthenticatedApiClient } = await import('@brightpath/shared/api');
  const backendApi = createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 30_000,
    cookieSession: { getCsrfToken: () => Promise.resolve(null), refreshSession: () => Promise.resolve(false) },
    expectJsonResponses: true,
  });
  backendApi.defaults.adapter = (config: InternalAxiosRequestConfig) => transport(config);
  return { backendApi };
});

import AuditSearch from '@/pages/admin/AuditSearch';

const fact = (id: string) => ({
  id,
  tenant_id: 'tenant-1',
  school_id: 'school-1',
  user_id: 'user-1',
  action: 'attendance_policy.draft',
  resource_type: 'attendance_policy_versions',
  resource_id: null,
  status: 'success',
  created_at: '2026-11-29T12:00:00.000Z',
});

const wire = (ids: string[]) => ({
  success: true,
  data: {
    data: ids.map(fact),
    meta: { consistency: 'LIVE_KEYSET', limit: 25, hasMore: false, nextCursor: null, complete_cohort: false, integrity: 'VERIFIED' },
  },
  meta: { timestamp: '2026-11-29T12:00:01.000Z' },
});

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuditSearch />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  requests.length = 0;
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});

describe('BP-AUDIT-SEARCH-001 F1: the screen reads the backend wire shape', () => {
  it('BP-AUDIT-SEARCH-001: a 200 body with facts shows the "Audit facts" table with one row per fact', async () => {
    answer = wire(['fact-1', 'fact-2']);
    renderScreen();
    const table = await screen.findByRole('table', { name: 'Audit facts' });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(document.querySelector('[data-row-id="fact-2"]')).not.toBeNull();
    expect(requests[0]).toBe('GET /audit/search');
  });

  it('BP-AUDIT-SEARCH-001: a 200 body with no facts shows the empty state and no table', async () => {
    answer = wire([]);
    renderScreen();
    expect(await screen.findByTestId('state-empty')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Audit facts' })).toBeNull();
  });
});
