/**
 * Shared render + fixtures for feature-49 international portal tests.
 * Each test file still declares its own vi.mock calls (hoisting).
 */
import React from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AlumniJourneyPage } from '@/lib/api/alumni-international';

export function wrap(ui: React.ReactElement): RenderResult {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function envelopeError(status: number, code: string, details: Record<string, unknown> | null = null) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, error: { code, message: code, details } } },
  });
}

export const ORG_ID = '11111111-1111-4111-8111-111111111111';
export const INTENT_ID = '22222222-2222-4222-8222-222222222222';

const refused = (claim: string, reasons: string[]) => ({ claim, supported: false, reasons });

export function journeyPage(overrides: Partial<AlumniJourneyPage> = {}): AlumniJourneyPage {
  return {
    data: [
      {
        id: 'aaaaaaaa-0000-4000-8000-000000000001',
        journey: 'alumni-directory',
        surface: 'PORTAL',
        declared_mode: 'CONNECTED_ONLY',
        effective_mode: 'CONNECTED_ONLY',
        admitted_in_profile: 'FIRST_SCHOOL_PORTAL_V1',
        provider_evidence_count: 0,
      },
      {
        id: 'aaaaaaaa-0000-4000-8000-000000000002',
        journey: 'alumni-events',
        surface: 'PORTAL',
        declared_mode: 'SIGNED_CACHE',
        effective_mode: 'CONNECTED_ONLY',
        admitted_in_profile: null,
        provider_evidence_count: 0,
      },
    ],
    claims_on_page: [
      refused('MOBILE_READY', ['O_49_3_NO_NATIVE_OR_PWA_JOURNEY', 'NO_ADMITTED_JOURNEY']),
      refused('NATIVE', ['O_49_3_NO_NATIVE_OR_PWA_JOURNEY', 'NO_ADMITTED_JOURNEY']),
      refused('PWA', ['O_49_3_NO_NATIVE_OR_PWA_JOURNEY', 'NO_ADMITTED_JOURNEY']),
      refused('MPESA_DONATION', ['OWNER_PROVIDER_001_NO_PROVIDER', 'PROVIDER_EVIDENCE_MISSING:alumni-directory', 'MERCHANT_EVIDENCE_MISSING:alumni-directory']),
      refused('SMS_REMINDER', ['OWNER_PROVIDER_001_NO_PROVIDER']),
      refused('WHATSAPP_LINK', ['OWNER_PROVIDER_001_NO_PROVIDER']),
    ] as AlumniJourneyPage['claims_on_page'],
    next_cursor: null,
    ...overrides,
  };
}
