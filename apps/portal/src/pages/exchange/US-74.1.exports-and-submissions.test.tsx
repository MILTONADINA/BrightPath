/**
 * US-74.1 (BP-BLUEPRINT-0457-AC-001): a refused submission shows a typed
 * correction in plain language and the UI never says "submitted" without a
 * success receipt; receipt rows read Accepted / Rejected / Correction needed
 * as text, and a correction opens a pre-filled NEW submission.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { SubmissionReceipts } from './SubmissionReceipts';
import ExportsAndSubmissions from './ExportsAndSubmissions';

const SUB = '90000000-0000-4000-8000-000000000001';
const summary = { id: SUB, connection: 'ministry-returns', schema_version: '2025-A', purpose: 'statutory_return',
  record_count: 2, accepted_count: 0, is_partial: false, corrects_submission_id: null, created_at: '2026-11-10T09:00:00.000Z' };

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
});

describe('US-74.1 exports and submissions', () => {
  it('BP-BLUEPRINT-0457-AC-001 shows a refused submission as a typed correction, never as submitted', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/exchange/submissions') {
        return Promise.resolve({ data: { items: [{ ...summary, status: 'refused', refusal_code: 'EXCHANGE.SCHEMA.VERSION_EXPIRED' }], next_cursor: null } });
      }
      return Promise.resolve({ data: { ...summary, intent_id: SUB, status: 'refused', refusal_code: 'EXCHANGE.SCHEMA.VERSION_EXPIRED',
        corrections: [{ field: 'schema_version', reason: 'expired', schemaVersion: '2025-A' }], latest_receipt_kind: null, receipts: [] } });
    });
    const user = userEvent.setup();
    renderScreen(<SubmissionReceipts isOnline />);
    expect(await screen.findByText('Refused before sending')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View receipts' }));
    expect(await screen.findByText(/schema version \(version 2025-A\): expired/)).toBeInTheDocument();
    expect(screen.queryByText(/submitted/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prepare a corrected submission' }));
    const dialog = await screen.findByRole('dialog', { name: 'New corrected submission' });
    expect(within(dialog).getByLabelText(/Schema version/)).toHaveValue('2025-A');
    expect(within(dialog).getByLabelText('Connection')).toHaveValue('ministry-returns');
  });

  it('labels receipt rows as text and says submitted only with a latest accepted receipt', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/exchange/submissions') return Promise.resolve({ data: { items: [{ ...summary, status: 'sent', refusal_code: null }], next_cursor: null } });
      return Promise.resolve({ data: { ...summary, intent_id: SUB, status: 'sent', refusal_code: null, corrections: [], latest_receipt_kind: 'correction_required',
        receipts: [
          { id: 'r1', kind: 'accepted', external_reference: 'MIN-1', corrections: [], received_at: '2026-11-10T10:00:00.000Z', recorded_at: '2026-11-10T10:00:00.000Z' },
          { id: 'r2', kind: 'correction_required', external_reference: 'MIN-2', corrections: [{ field: 'upi', reason: 'unknown' }], received_at: '2026-11-11T10:00:00.000Z', recorded_at: '2026-11-11T10:00:00.000Z' },
        ] } });
    });
    const user = userEvent.setup();
    renderScreen(<SubmissionReceipts isOnline />);
    await user.click(await screen.findByRole('button', { name: 'View receipts' }));
    const table = await screen.findByRole('table', { name: 'Receipt chain' });
    expect(within(table).getByText('Accepted')).toBeInTheDocument();
    expect(within(table).getByText('Correction needed')).toBeInTheDocument();
    expect(screen.queryByText(/Submitted/)).not.toBeInTheDocument();
    await user.click(within(table).getByRole('button', { name: 'Correct' }));
    expect(await screen.findByRole('dialog', { name: 'New corrected submission' })).toBeInTheDocument();
  });

  it('shows the empty state, and the denied state names the missing capability', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/exchange/export-snapshots') return Promise.resolve({ data: { items: [], next_cursor: null } });
      return Promise.reject(Object.assign(new Error('forbidden'), {
        isAxiosError: true,
        response: { status: 403, data: { error: { code: 'CAPABILITY_REQUIRED', details: { capability: 'export.generate' } } } },
      }));
    });
    const user = userEvent.setup();
    renderScreen(<ExportsAndSubmissions />);
    expect(await screen.findByText('No exports yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New export' }));
    expect(await screen.findByText(/"export.generate" permission/)).toBeInTheDocument();
  });

  it('offline: shows the banner and loads or queues nothing', () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    renderScreen(<ExportsAndSubmissions />);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });
});
