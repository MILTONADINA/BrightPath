/**
 * Shared fixtures for the feature-49 outcome screen tests. vi.mock calls stay
 * in each test file (they are hoisted per file); this module only builds
 * render wrappers, envelope errors and response fixtures.
 */
import React from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type {
  AlumniEmploymentReport,
  AlumniGeographyProjection,
  AlumniMetricRead,
} from '@/lib/api/alumni-outcomes';

export const ORG = '11111111-1111-4111-8111-111111111111';
export const COHORT = '22222222-2222-4222-8222-222222222222';
export const METRIC = '33333333-3333-4333-8333-333333333333';

export function renderWithProviders(ui: React.ReactElement, path = '/'): RenderResult {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-shaped rejection carrying the canonical `{ error: { code } }` envelope. */
export function envelopeError(code: string, details?: Record<string, unknown>, status = 418) {
  // Status is deliberately meaningless: clients discriminate by code only.
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, error: { code, message: code, ...(details && { details }) } } },
  });
}

/** A request that never reached the server (no response). */
export function networkError() {
  return Object.assign(new Error('Network Error'), { response: undefined });
}

export function metricFixture(overrides: Partial<AlumniMetricRead> = {}): AlumniMetricRead {
  return {
    id: METRIC,
    as_of: '2026-10-01T00:00:00.000Z',
    completeness: 'COMPLETE',
    suppressed: false,
    missing_elements: [],
    numerator: '62',
    denominator: '200',
    nonresponse_count: 138,
    window: '2025-2026 academic year',
    ...overrides,
  };
}

export function employmentFixture(overrides: Partial<AlumniEmploymentReport> = {}): AlumniEmploymentReport {
  return {
    cohort: {
      id: COHORT,
      purpose: 'RESEARCH',
      period_start: '2025-01-01T00:00:00.000Z',
      period_end: '2025-12-31T00:00:00.000Z',
      provenance_ref: 'Graduate tracer survey 2025 v2',
      selection_bias_note: 'Respondents skew toward alumni living in Nairobi.',
      member_digest: 'abc',
    },
    denominator: 200,
    coverage: 'PARTIAL',
    categories: [
      { key: 'EMPLOYED', count: 50, suppressed: false, reason: null },
      { key: 'NONRESPONSE', count: 138, suppressed: false, reason: null },
      { key: 'GRANT_ABSENT', count: null, suppressed: true, reason: 'BELOW_MIN_COHORT' },
    ],
    industries: [
      { key: 'Agriculture', count: 30, suppressed: false, reason: null },
      { key: 'Mining', count: null, suppressed: true, reason: 'BELOW_MIN_COHORT' },
      { key: 'Retail', count: null, suppressed: true, reason: 'COMPLEMENTARY' },
    ],
    salary: { state: 'NOT_MEASURED', reason: 'NO_APPROVED_SALARY_COLLECTION' },
    nonresponse_is_unemployment: false,
    ...overrides,
  };
}

export function geographyFixture(overrides: Partial<AlumniGeographyProjection> = {}): AlumniGeographyProjection {
  return {
    level: 'COUNTRY',
    as_of: '2026-10-01T00:00:00.000Z',
    total: 120,
    regions: [
      { key: 'KE', count: 90, suppressed: false, reason: null },
      { key: 'UG', count: 25, suppressed: false, reason: null },
      { key: 'TZ', count: null, suppressed: true, reason: 'BELOW_MIN_COHORT' },
    ],
    person_markers: [],
    ...overrides,
  };
}

export const authAdmin = {
  getCurrentOrganizationId: () => ORG,
  hasAnyRole: () => true,
  hasRole: () => true,
  roles: [{ role: 'admin' }],
  profile: { id: 'u1', tenant_id: 't1' },
  user: { id: 'u1' },
  isLoading: false,
};

export const authStaff = { ...authAdmin, hasAnyRole: () => false, hasRole: () => false, roles: [{ role: 'teacher' }] };
