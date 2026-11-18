/**
 * Shared helpers for the feature 04 admissions screen tests. Each test file
 * declares its own vi.mock calls (they are hoisted per file).
 */
import React from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

export const ORG = '11111111-1111-4111-8111-111111111111';
export const APP_ID = '22222222-2222-4222-8222-222222222222';
export const DECISION_ID = '33333333-3333-4333-8333-333333333333';
export const OFFER_ID = '44444444-4444-4444-8444-444444444444';
export const LEAD_ID = '55555555-5555-4555-8555-555555555555';
export const USER_ID = '66666666-6666-4666-8666-666666666666';

/** An axios-like error carrying the canonical `{ error: { code } }` envelope. */
export function apiError(status: number, code: string) {
  return Object.assign(new Error(code), { response: { status, data: { error: { code } } } });
}

/** A transport failure with no response: the outcome is unknown. */
export function lostResponse() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export function renderAt(path: string, pattern: string, element: React.ReactElement): RenderResult {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pattern} element={element} />
      </Routes>
    </MemoryRouter>,
  );
}

export function readModel(overrides: Record<string, unknown> = {}) {
  return {
    id: APP_ID,
    organization_id: ORG,
    state: 'DECIDED',
    version: 3,
    display_state: 'DECIDED_NO_OFFER',
    evidence_changed_since_review: false,
    created_at: '2026-11-01T08:00:00.000Z',
    updated_at: '2026-11-02T08:00:00.000Z',
    latest_review: null,
    decision: {
      id: DECISION_ID, outcome: 'ADMIT', decision_version: 1, notice_state: 'PENDING',
      created_at: '2026-11-02T08:00:00.000Z',
    },
    current_offer: null,
    offer_history: [],
    capacity_reservation: null,
    offer_response: null,
    ...overrides,
  };
}

export function offer(overrides: Record<string, unknown> = {}) {
  return {
    id: OFFER_ID,
    offer_version: 2,
    offer_state: 'ISSUED',
    terms_version: 'T-2026',
    expires_at: '2026-12-15T20:59:59.000Z',
    local_deadline: '2026-12-15',
    superseded_at: null,
    expired_at: null,
    created_at: '2026-11-03T08:00:00.000Z',
    ...overrides,
  };
}

/** Body and headers of the n-th POST made through the mocked backendApi. */
export function postCall(mock: { mock: { calls: unknown[][] } }, n = 0) {
  const [path, body, config] = mock.mock.calls[n] as [string, Record<string, unknown>, { headers: Record<string, string> }];
  return { path, body, headers: config?.headers ?? {} };
}
