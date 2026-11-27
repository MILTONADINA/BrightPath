/**
 * Feature 18 FR-007 / FR-020: generate, download and revoke one settlement
 * export. States: generating, ready, download time passed, revoked; plus
 * error with request id, offline (nothing queued) and denied. Downloaded
 * bytes are handed straight to a file and never stored by the portal.
 */
import { useRef, useState } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { generateExport, getExportSnapshot, revokeExport } from '@/lib/api/financial/finance-adjustments/client';
import { offlineFailure, type FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';
import { IntentLedger } from '@/lib/api/financial/finance-adjustments/intent';
import type { ExportRecord, GenerateExportInput } from '@/lib/api/financial/finance-adjustments/types';
import { AdjustmentsPageShell, EmptyState, FailureNotice } from './components/AdjustmentsStatus';
import { ExportGenerateForm } from './components/ExportGenerateForm';
import { ExportSummary } from './components/ExportSummary';
import { exportViewState, saveSnapshotFile } from './export-download-helper';

export default function ExportsPage() {
  const online = useOnlineStatus();
  const generateLedger = useRef(new IntentLedger());
  const revokeLedger = useRef(new IntentLedger());
  const [record, setRecord] = useState<ExportRecord | null>(null);
  const [generating, setGenerating] = useState(false);
  const [busy, setBusy] = useState<'download' | 'revoke' | null>(null);
  const [failure, setFailure] = useState<FinanceAdjustmentsFailure | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const generate = async (input: GenerateExportInput) => {
    if (generating) return;
    if (!online) return setFailure(offlineFailure());
    setGenerating(true);
    setFailure(null);
    setNotice(null);
    const key = JSON.stringify([input.kind, input.as_of, input.purpose]);
    const result = await generateExport(input, generateLedger.current.intentFor(key));
    setGenerating(false);
    if (result.ok) {
      generateLedger.current.clear();
      setRecord(result.value);
      setUnavailable(false);
    } else setFailure(result.failure);
  };

  const download = async () => {
    if (!record || busy) return;
    if (!online) return setFailure(offlineFailure());
    setBusy('download');
    setFailure(null);
    setNotice(null);
    const result = await getExportSnapshot(record.id);
    setBusy(null);
    if (!result.ok) {
      if (result.failure.kind === 'not_found') setUnavailable(true);
      setFailure(result.failure);
      return;
    }
    setNotice(
      saveSnapshotFile(result.value)
        ? 'The file was handed to your browser to save. It is not kept by this page.'
        : 'This browser cannot save the file. Try another browser.',
    );
  };

  const revoke = async () => {
    if (!record || busy) return;
    if (!online) return setFailure(offlineFailure());
    setBusy('revoke');
    setFailure(null);
    setNotice(null);
    const result = await revokeExport(record.id, revokeLedger.current.intentFor(`revoke:${record.id}`));
    setBusy(null);
    if (result.ok) setRecord(result.value);
    else setFailure(result.failure);
  };

  const state = record ? exportViewState(record, Date.now()) : null;

  return (
    <AdjustmentsPageShell
      id="exports-title"
      title="Settlement exports"
      description="Generate a fixed snapshot of settlements up to an as-of time, download it before it expires, or revoke it."
      online={online}
    >
      {failure ? <FailureNotice failure={failure} /> : null}
      {notice ? <EmptyState message={notice} /> : null}
      <ExportGenerateForm
        generating={generating}
        online={online}
        retryLabel={failure?.kind === 'indeterminate' && !record}
        onGenerate={(input) => { void generate(input); }}
      />
      {record && state ? (
        <ExportSummary
          record={record}
          state={unavailable && state === 'ready' ? 'expired' : state}
          busy={busy}
          online={online}
          onDownload={() => { void download(); }}
          onRevoke={() => { void revoke(); }}
        />
      ) : null}
    </AdjustmentsPageShell>
  );
}
