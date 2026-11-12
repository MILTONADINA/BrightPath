/**
 * Shared fixtures for the BPB-ALUMNI-PROFILE-CONSENT staff consent view tests
 * (US-50.2, FR-011, FR-012, FR-013). Not a test file itself. Each test file
 * mocks `@/lib/api/backendApi`, `@/contexts/AuthContext` and
 * `@/hooks/useOnlineStatus` before importing the view, then routes GETs here.
 */
import type { ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const ALUMNI_ID = '11111111-1111-4111-8111-111111111111';

export type Reply = { data: unknown } | { error: unknown };

export const denied = (status = 403) => ({
  error: { response: { status, data: { error: { code: 'FORBIDDEN', message: 'Capability not granted' } } } },
});
export const serverError = () => ({ error: { response: { status: 500, data: { error: { code: 'INTERNAL' } } } } });

export function privateGrantStates() {
  return {
    alumni_id: ALUMNI_ID,
    grants: ['DIRECTORY', 'MENTORSHIP', 'RECRUITMENT', 'RESEARCH', 'FUNDRAISING'].map((purpose) => ({
      purpose,
      state: 'NONE',
      version: 0,
      audience: null,
      window_end: null,
    })),
    directory: { state: 'PRIVATE', version: 0, discoverable: false },
  };
}

export function emptyHistory() {
  return {
    identity: { alumni_id: ALUMNI_ID, version: 1 },
    awards: [],
    contacts: [],
    visibility: [],
    purpose_grants: [],
    directory: [],
    free_text: [],
    external_profiles: [],
  };
}

export function staffRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: ALUMNI_ID,
    tenant_id: 'tenant-1',
    student_id: 'student-1',
    full_name: 'Amina Okafor',
    alumni_employment: [],
    disclosure: { audience: 'STAFF', purpose: 'DIRECTORY', granted_fields: [] },
    ...overrides,
  };
}

export interface Routes {
  record?: Reply;
  grantStates?: Reply;
  history?: Reply;
  awards?: Reply;
}

/** Builds a backendApi.get implementation keyed by the four staff read paths. */
export function routeGets(routes: Routes) {
  const base = `/alumni/${ALUMNI_ID}`;
  const table: Record<string, Reply> = {
    [base]: routes.record ?? { data: staffRecord() },
    [`${base}/grant-states`]: routes.grantStates ?? { data: privateGrantStates() },
    [`${base}/history`]: routes.history ?? { data: emptyHistory() },
    [`${base}/awards`]: routes.awards ?? { data: [] },
  };
  return async (url: string) => {
    const reply = table[url];
    if (!reply) throw { response: { status: 404, data: { error: { code: 'NOT_FOUND' } } } };
    if ('error' in reply) throw reply.error;
    return { data: reply.data };
  };
}

export function renderWithQuery(ui: ReactNode): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
