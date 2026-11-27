/**
 * Shared helpers for the feature 90 transcript queue tests. Each test file still declares
 * its own vi.mock calls (they are hoisted per file).
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export function renderWithQuery(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/** An axios-shaped error with a registered code and HTTP status. */
export function apiError(status: number, code?: string) {
  return Object.assign(new Error(code ?? `HTTP ${status}`), {
    response: { status, data: code ? { code, message: code } : {} },
  });
}

export const QUEUE_ROW = {
  id: '11111111-1111-4111-8111-111111111111',
  purpose: 'scholarship',
  destination: 'Legacy free text',
  status: 'pending',
  fee_paid: true,
  created_at: '2026-06-01T00:00:00.000Z',
  students: { first_name: 'Amina', last_name: 'Otieno', admission_number: 'ADM-1' },
};

export const ISSUANCE = {
  id: '22222222-2222-4222-8222-222222222222',
  request_id: QUEUE_ROW.id,
  issuance_no: 1,
  issuer_id: 'registry-office',
  schema_version: 2,
  source_projection_id: '33333333-3333-4333-8333-333333333333',
  source_content_address: 'sha256:source',
  artifact_digest: 'sha256:artifact',
  algorithm: 'ed25519',
  key_version: 3,
  transitions: [
    { state: 'requested', at: '2026-02-03T08:00:00.000Z' },
    { state: 'source_frozen', at: '2026-02-03T08:00:01.000Z' },
    { state: 'generating', at: '2026-02-03T08:00:02.000Z' },
    { state: 'verified', at: '2026-02-03T08:00:03.000Z' },
    { state: 'issued', at: '2026-02-03T08:00:04.000Z' },
  ],
  supersedes: null,
  issued_at: '2026-02-03T08:00:04.000Z',
  retrieval_expires_at: '2026-03-03T08:00:04.000Z',
};

export const ISSUANCE_RECORD = {
  id: ISSUANCE.id,
  request_id: QUEUE_ROW.id,
  issuance_no: 1,
  issuer_id: 'registry-office',
  schema_version: 2,
  issued_at: ISSUANCE.issued_at,
  artifact_digest: 'sha256:artifact',
  supersedes: null,
  superseded_by: null as string | null,
  verification: {
    algorithm: 'ed25519',
    key_version: 3,
    key_found: true,
    key_state: 'active' as string | null,
    digest_matches: true,
    signature_valid: true,
  },
};
