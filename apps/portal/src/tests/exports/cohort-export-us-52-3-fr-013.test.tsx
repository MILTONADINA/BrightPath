/**
 * US-52.3 + FR-012/FR-013/FR-014 (BP-EXPORT-RETRIEVE-AC-001, BP-BLUEPRINT-0435-AC-001):
 * every retrieval goes through POST /exports/:id/retrievals then the proxy read; the
 * irreversibility notice is shown before the first retrieval and on revoke; revoke
 * never claims recall; typed errors save no bytes; the grant is never persisted,
 * cached or logged. Written, not run (owner order 2026-11-10).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const mockPost = vi.fn();
const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: (...a: unknown[]) => mockPost(...a),
    get: (...a: unknown[]) => mockGet(...a),
  },
}));
vi.mock('@/lib/featureFlags', () => ({
  featureFlags: { isEnabled: vi.fn(async () => true) },
}));

import { ExportActions, REVOKE_CONFIRM_TEXT } from '@/components/exports/ExportActions';
import { EXPORT_IRREVERSIBILITY_TEXT } from '@/components/exports/ExportIrreversibilityNotice';
import { ExportStatusDetails } from '@/pages/exports/ExportStatusPage';
import { downloadCohortExport, type CohortExportDownloadDeps } from '@/lib/cohort-exports/download';
import { classifyCohortExportError, COHORT_EXPORT_ERROR_MESSAGES } from '@/lib/cohort-exports/errors';
import type { CohortExportJob } from '@/lib/cohort-exports/types';

const job: CohortExportJob = {
  id: '44444444-4444-4444-8444-444444444444',
  purpose: 'ADMINISTRATIVE_REPORT',
  catalogue_operation_id: 'export.administrative_report.request',
  state: 'READY',
  failure_reason: null,
  completeness: 'COMPLETE',
  cohort_row_count: 10,
  truncation_evidence: null,
  as_of: '2026-11-10T09:30:00.000Z',
  expires_at: '2999-01-01T00:00:00.000Z',
  state_age_seconds: 5,
  document_state: null,
  irreversibility_notice_key: 'export.retrieval.irreversible_notice',
};

const grant = {
  retrieval_id: '55555555-5555-4555-8555-555555555555',
  grant_kind: 'PROXY' as const,
  expires_at: '2999-01-01T00:05:00.000Z',
  artifact_digest: 'f'.repeat(64),
  chunk_bytes: 1048576,
  irreversibility_notice_key: 'export.retrieval.irreversible_notice',
  irreversibility_notice: EXPORT_IRREVERSIBILITY_TEXT,
};

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { qc, ...render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>) };
}

beforeEach(() => {
  mockPost.mockReset();
  mockGet.mockReset();
  vi.stubEnv('VITE_FF_COHORT_EXPORTS', 'true');
});

describe('US-52.3 download path', () => {
  it('retains exact CSV bytes when a UTF-8 character crosses a chunk boundary', async () => {
    const bytes = new TextEncoder().encode('\uFEFF"name","note"\r\n"Ama","é,one"\r\n');
    const boundary = bytes.indexOf(0xc3) + 1;
    const saved: Blob[] = [];
    const deps: CohortExportDownloadDeps = {
      retrieve: vi.fn(async () => grant),
      readChunk: vi
        .fn()
        .mockResolvedValueOnce({ bytes: bytes.slice(0, boundary).buffer, last: false })
        .mockResolvedValueOnce({ bytes: bytes.slice(boundary).buffer, last: true }),
      save: (blob) => {
        saved.push(blob);
      },
    };
    await downloadCohortExport(job, 'intent-utf8', deps);
    expect(saved).toHaveLength(1);
    const result = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(saved[0]);
    });
    expect(Array.from(new Uint8Array(result))).toEqual(Array.from(bytes));
  });

  it.each([new Uint8Array([0xc3]), new TextEncoder().encode('name,note\nAma,=1+1\n')])(
    'saves nothing when bytes are invalid UTF-8 or require unsafe artifact rewriting',
    async (bytes) => {
      const save = vi.fn();
      const deps: CohortExportDownloadDeps = {
        retrieve: vi.fn(async () => grant),
        readChunk: vi.fn(async () => ({ bytes: bytes.buffer, last: true })),
        save,
      };
      await expect(downloadCohortExport(job, 'intent-invalid', deps)).rejects.toThrow();
      expect(save).not.toHaveBeenCalled();
    }
  );

  it('requests a retrieval grant, reads every chunk, then saves exactly once', async () => {
    const save = vi.fn();
    const deps: CohortExportDownloadDeps = {
      retrieve: vi.fn(async () => grant),
      readChunk: vi
        .fn()
        .mockResolvedValueOnce({ bytes: new ArrayBuffer(4), last: false })
        .mockResolvedValueOnce({ bytes: new ArrayBuffer(2), last: true }),
      save,
    };
    await downloadCohortExport(job, 'intent-1', deps);
    expect(deps.retrieve).toHaveBeenCalledWith(job.id, 'ADMINISTRATIVE_REPORT', 'intent-1');
    expect(deps.readChunk).toHaveBeenNthCalledWith(1, job.id, grant.retrieval_id, 0);
    expect(deps.readChunk).toHaveBeenNthCalledWith(2, job.id, grant.retrieval_id, 1);
    expect(save).toHaveBeenCalledTimes(1);
    expect((save.mock.calls[0][0] as Blob).size).toBe(6);
  });

  it('saves no bytes when a later chunk is denied (revoked mid-download)', async () => {
    const save = vi.fn();
    const denied = { response: { status: 404, data: { error: { code: 'EXPORT.REVOKED' } } } };
    const deps: CohortExportDownloadDeps = {
      retrieve: vi.fn(async () => grant),
      readChunk: vi.fn().mockResolvedValueOnce({ bytes: new ArrayBuffer(4), last: false }).mockRejectedValueOnce(denied),
      save,
    };
    await expect(downloadCohortExport(job, 'intent-2', deps)).rejects.toBe(denied);
    expect(save).not.toHaveBeenCalled();
  });

  it('fails closed when the chunk boundary header is missing', async () => {
    const save = vi.fn();
    const deps: CohortExportDownloadDeps = {
      retrieve: vi.fn(async () => grant),
      readChunk: vi.fn(async () => ({ bytes: new ArrayBuffer(1), last: null })),
      save,
    };
    await expect(downloadCohortExport(job, 'intent-3', deps)).rejects.toThrow();
    expect(save).not.toHaveBeenCalled();
  });

  it('gives a clear message for each typed retrieval denial', () => {
    const cases: Array<[string, keyof typeof COHORT_EXPORT_ERROR_MESSAGES]> = [
      ['EXPORT.EXPIRED', 'expired'],
      ['EXPORT.REVOKED', 'revoked'],
      ['EXPORT.RECIPIENT.MISMATCH', 'recipient_mismatch'],
      ['EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE', 'receipt_unavailable'],
    ];
    for (const [code, kind] of cases) {
      const info = classifyCohortExportError({ response: { status: 404, data: { error: { code } } } }, true);
      expect(info.kind).toBe(kind);
      expect(info.message).toMatch(/Nothing was downloaded/);
    }
  });
});

describe('US-52.3 / FR-012 notice before the first retrieval', () => {
  it('shows the irreversibility notice before any retrieval request is sent', async () => {
    mockPost.mockResolvedValue({ data: grant });
    mockGet.mockResolvedValue({ data: new ArrayBuffer(1), headers: { 'x-export-last-chunk': 'true' } });
    const createUrl = vi.fn(() => 'blob:local');
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() });
    wrap(<ExportActions job={job} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(await screen.findByText(EXPORT_IRREVERSIBILITY_TEXT)).toBeInTheDocument();
    expect(screen.getByText(/Once downloaded, this file cannot be recalled/)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'I understand, download' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/exports/${job.id}/retrievals`);
    expect(body).toMatchObject({ purpose: 'ADMINISTRATIVE_REPORT' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    expect(mockGet.mock.calls[0][0]).toBe(`/exports/${job.id}/content`);
  });

  it('never stores the retrieval grant in browser storage or the query cache', async () => {
    mockPost.mockResolvedValue({ data: grant });
    mockGet.mockResolvedValue({ data: new ArrayBuffer(1), headers: { 'x-export-last-chunk': 'true' } });
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:local'), revokeObjectURL: vi.fn() });
    const log = vi.spyOn(console, 'log');
    const { qc } = wrap(<ExportActions job={job} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    fireEvent.click(await screen.findByRole('button', { name: 'I understand, download' }));
    await screen.findByText('The file was downloaded to this device.');
    const serialized = JSON.stringify([
      qc.getQueryCache().getAll().map((q) => q.state.data),
      qc.getMutationCache().getAll().map((m) => m.state.data),
      { ...localStorage },
      { ...sessionStorage },
    ]);
    expect(serialized).not.toContain(grant.retrieval_id);
    expect(JSON.stringify(log.mock.calls)).not.toContain(grant.retrieval_id);
  });
});

describe('FR-013 revoke stops future access and never claims recall', () => {
  it('confirms revoke with the irreversibility notice and posts once', async () => {
    mockPost.mockResolvedValue({ data: { ...job, state: 'REVOKED_FOR_FUTURE_ACCESS' } });
    wrap(<ExportActions job={job} />);
    fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
    expect(await screen.findByText(REVOKE_CONFIRM_TEXT)).toBeInTheDocument();
    expect(screen.getByText(EXPORT_IRREVERSIBILITY_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/was recalled|has been recalled|deleted from/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke future access' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/exports/${job.id}/revoke`);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows "Access removed" with the cannot-be-recalled statement and no Download', () => {
    wrap(<ExportStatusDetails job={{ ...job, state: 'REVOKED_FOR_FUTURE_ACCESS' }} />);
    expect(screen.getByText('Access removed', { selector: '.MuiAlertTitle-root' })).toBeInTheDocument();
    expect(screen.getByText(/cannot be recalled/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
    expect(screen.queryByText(/was recalled|has been recalled|deleted from/i)).toBeNull();
  });
});
