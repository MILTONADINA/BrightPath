/**
 * Shared fixtures for the feature 44 contribution row tests (US-44.1..4).
 * Each test file declares its own vi.mock calls (they are hoisted per file).
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type {
  ContributionDetail,
  ContributionInstant,
  ContributionItem,
} from '@/lib/api/alumni-contributions';

export const ALUMNUS_ID = '11111111-1111-4111-8111-111111111111';
export const RELATIONSHIP_ID = '22222222-2222-4222-8222-222222222222';
export const SETTLEMENT_ID = '33333333-3333-4333-8333-333333333333';
export const POLICY_ID = '44444444-4444-4444-8444-444444444444';
export const LONG_NAME = 'Nkosazana Wanjiru-Okonkwo Abdirahman Mensah-Bonsu Adeyemi-Oluwaseun';

export function instant(local: string, source = 'offer_operation'): ContributionInstant {
  return { local, timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian', source };
}

export function makeItem(overrides: Partial<ContributionItem> = {}): ContributionItem {
  return {
    id: overrides.id ?? '55555555-5555-4555-8555-555555555555',
    family: 'in_kind',
    state: 'OFFERED',
    alumni_id: ALUMNUS_ID,
    relationship_version_id: RELATIONSHIP_ID,
    finance_settlement_id: null,
    instants: {
      offer_at: instant('2026-03-01T10:00:00'),
      receipt_at: null,
      acceptance_at: null,
      allocation_at: null,
      service_completed_at: null,
    },
    ...overrides,
  };
}

export function makeDetail(overrides: Partial<ContributionDetail> = {}): ContributionDetail {
  return {
    ...makeItem(overrides),
    restricted_allocation_id: null,
    acceptance_versions: [],
    acceptance_versions_truncated: false,
    custody_completion: null,
    approved_valuation_policy_version_id: POLICY_ID,
    ...overrides,
  };
}

/** An axios-shaped error with the platform envelope { error: { code } }. */
export function httpError(status: number, code?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    response: { status, data: code ? { error: { code } } : {} },
  });
}

/** A lost response: the request may have committed but no answer arrived. */
export function lostResponse() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export function renderWithQuery(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
