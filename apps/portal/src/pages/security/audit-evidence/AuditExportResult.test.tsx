import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AuditExportSnapshot } from '@/lib/api/auditEvidence';
import { EXPORT_IRREVERSIBILITY_TEXT } from '@/components/exports/ExportIrreversibilityNotice';
import { AUDIT_EVIDENCE_ACK_TEXT } from '@/components/security/audit-evidence-download-warning.helpers';
import { AuditExportResult } from './AuditExportResult';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

const api = vi.hoisted(() => ({ requestAuditExportDownload: vi.fn() }));

vi.mock('@/lib/api/auditEvidence', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/auditEvidence')>()),
  requestAuditExportDownload: api.requestAuditExportDownload,
}));

const R = AUDIT_EVIDENCE_COPY.result;

const SNAPSHOT: AuditExportSnapshot = {
  id: 'exp-1',
  status: 'READY',
  purpose: 'LEGAL_HOLD',
  scope_kind: 'SCHOOL',
  organization_id: 'school-9',
  window_start: '2026-01-01T08:00:00.000Z',
  window_end: '2026-02-01T08:00:00.000Z',
  upper_sequence: 10,
  declared_total: 10,
  completeness: 'COMPLETE',
  policy_version: 'p1',
  manifest_digest: 'abc',
  manifest: null,
  expires_at: '2026-03-01T08:00:00.000Z',
  created_at: '2026-02-01T09:00:00.000Z',
};

function renderResult() {
  render(<AuditExportResult initial={SNAPSHOT} tenantId="t-1" online onNewExport={vi.fn()} />);
}

describe('Feature 78 FR-005 (BP-AUDIT-EXPORT-001) portal export download: accessible irreversible-disclosure warning', () => {
  beforeEach(() => {
    api.requestAuditExportDownload.mockReset();
    api.requestAuditExportDownload.mockResolvedValue(undefined);
  });

  it('FR-005 Download opens a labelled dialog with the purpose, scope and irreversible-disclosure warning and requests no bytes', async () => {
    renderResult();
    fireEvent.click(screen.getByRole('button', { name: R.download }));
    const dialog = await screen.findByRole('dialog', { name: 'Download audit evidence' });
    expect(dialog.textContent).toContain('Purpose: Legal hold');
    expect(dialog.textContent).toContain('Scope: school school-9');
    expect(dialog.textContent).toContain(EXPORT_IRREVERSIBILITY_TEXT);
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(api.requestAuditExportDownload).not.toHaveBeenCalled();
  });

  it('FR-005 the download cannot proceed without the explicit acknowledgement', async () => {
    renderResult();
    fireEvent.click(screen.getByRole('button', { name: R.download }));
    await screen.findByRole('dialog');
    const confirm = screen.getByRole('button', { name: 'Download' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    expect(api.requestAuditExportDownload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: AUDIT_EVIDENCE_ACK_TEXT }));
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(api.requestAuditExportDownload).toHaveBeenCalledWith('exp-1', 't-1')
    );
    expect(api.requestAuditExportDownload).toHaveBeenCalledTimes(1);
  });

  it('FR-005 connectivity lost while the warning is open disables its Download, so no bytes are requested', async () => {
    const onNewExport = vi.fn();
    const { rerender } = render(
      <AuditExportResult initial={SNAPSHOT} tenantId="t-1" online onNewExport={onNewExport} />
    );
    fireEvent.click(screen.getByRole('button', { name: R.download }));
    await screen.findByRole('dialog');
    rerender(
      <AuditExportResult
        initial={SNAPSHOT}
        tenantId="t-1"
        online={false}
        onNewExport={onNewExport}
      />
    );
    fireEvent.click(screen.getByRole('checkbox', { name: AUDIT_EVIDENCE_ACK_TEXT }));
    const confirm = screen.getByRole('button', { name: 'Download' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    expect(api.requestAuditExportDownload).not.toHaveBeenCalled();
  });

  it('FR-005 Escape (keyboard) and Cancel dismiss the warning without any download', async () => {
    renderResult();
    fireEvent.click(screen.getByRole('button', { name: R.download }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: R.download }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('checkbox', { name: AUDIT_EVIDENCE_ACK_TEXT }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.requestAuditExportDownload).not.toHaveBeenCalled();
  });
});
