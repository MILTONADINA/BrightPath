import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AuditExportSnapshot } from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_ACK_TEXT } from '@/components/security/audit-evidence-download-warning.helpers';
import { AuditExportResult } from './AuditExportResult';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

const http = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: http.get, post: vi.fn() } }));

const SNAPSHOT: AuditExportSnapshot = {
  id: 'exp-1',
  status: 'READY',
  purpose: 'LEGAL_HOLD',
  scope_kind: 'TENANT',
  organization_id: null,
  window_start: '2026-01-01T08:00:00.000Z',
  window_end: '2026-02-01T08:00:00.000Z',
  upper_sequence: 2,
  declared_total: 2,
  completeness: 'COMPLETE',
  policy_version: 'p1',
  manifest_digest: 'abc',
  manifest: null,
  expires_at: '2026-03-01T08:00:00.000Z',
  created_at: '2026-02-01T09:00:00.000Z',
};

const line = (value: object) => `${JSON.stringify(value)}\n`;
const HEAD = line({ type: 'manifest', manifest: {} }) + line({ type: 'fact', entry: {} });
const END = line({ type: 'end', fact_count: 1, completeness: 'COMPLETE' });

async function download(body: string) {
  http.get.mockResolvedValue({ data: new Blob([body], { type: 'application/x-ndjson' }) });
  render(<AuditExportResult initial={SNAPSHOT} online onNewExport={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: AUDIT_EVIDENCE_COPY.result.download }));
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('checkbox', { name: AUDIT_EVIDENCE_ACK_TEXT }));
  fireEvent.click(screen.getByRole('button', { name: 'Download' }));
  await waitFor(() => expect(http.get).toHaveBeenCalledTimes(1));
}

describe('Feature 78 FR-005 (BP-AUDIT-EXPORT-001) portal download: only an artifact with its end line is presented as complete', () => {
  let saved: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    http.get.mockReset();
    saved = vi.fn<() => void>();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(saved);
    URL.createObjectURL = vi.fn(() => 'blob:audit');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['ends with a stopped line', HEAD + line({ type: 'stopped', fact_count: 1 })],
    ['was cut short mid-line', `${HEAD}{"type":"fa`],
    ['has no trailer line', HEAD],
    ['has an end line cut before its newline', HEAD + END.slice(0, -1)],
    ['is empty', ''],
  ])('FR-005 an artifact that %s is announced as incomplete and not saved', async (_name, body) => {
    await download(body);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Download incomplete. No file was saved. Try again.'
    );
    expect(saved).not.toHaveBeenCalled();
  });

  it('FR-005 an artifact whose last line is its end line is saved with no error', async () => {
    await download(HEAD + END);
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
