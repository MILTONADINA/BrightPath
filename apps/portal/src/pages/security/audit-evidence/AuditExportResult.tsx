import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  getAuditExport,
  requestAuditExportDownload,
  verifyAuditManifest,
  type AuditExportSnapshot,
  type AuditVerification,
} from '@/lib/api/auditEvidence';
import { AuditEvidenceDownloadWarning } from '@/components/security/AuditEvidenceDownloadWarning';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { formatAuditDate } from './audit-export-form';
import { AuditErrorView, AuditVerificationLine } from './AuditStateViews';
import { useAuditRequest } from './useAuditRequest';

const R = AUDIT_EVIDENCE_COPY.result;

function factCount(snapshot: AuditExportSnapshot): number | null {
  const count = snapshot.manifest?.fact_count;
  return typeof count === 'number' ? count : null;
}

/**
 * The created snapshot: manifest digest, fact count, completeness (PARTIAL is
 * labelled with the declared total, never presented as complete), expiry and
 * verification status. Download and verify are online-only actions. FR-005:
 * Download first opens the irreversible-disclosure warning; bytes are
 * requested only after its explicit acknowledgement and Download.
 */
export function AuditExportResult({
  initial,
  tenantId,
  online,
  onNewExport,
}: {
  initial: AuditExportSnapshot;
  tenantId?: string;
  online: boolean;
  onNewExport: () => void;
}) {
  const refresh = useAuditRequest<AuditExportSnapshot>();
  const download = useAuditRequest<void>();
  const verification = useAuditRequest<AuditVerification>();
  const snapshot = refresh.data ?? initial;
  const partial = snapshot.completeness === 'PARTIAL';
  const count = factCount(snapshot);
  const expired = snapshot.status === 'EXPIRED';
  const [warningOpen, setWarningOpen] = useState(false);
  const scopeLabel = snapshot.organization_id
    ? AUDIT_EVIDENCE_COPY.exports.scopeSchool(snapshot.organization_id)
    : AUDIT_EVIDENCE_COPY.exports.scopeTenant;

  const facts: Array<[string, string]> = [
    [R.status, R.statuses[snapshot.status] ?? snapshot.status],
    [R.digest, snapshot.manifest_digest],
    [R.count, count === null ? '' : count.toLocaleString('en')],
    [R.completeness, partial ? R.partial(snapshot.declared_total) : R.complete],
    [R.expires, formatAuditDate(snapshot.expires_at)],
    [R.policy, snapshot.policy_version],
  ];

  const runVerify = () => {
    const manifest = snapshot.manifest;
    if (!manifest) return;
    void verification.run(() =>
      verifyAuditManifest({ manifest, ...(tenantId ? { tenant_id: tenantId } : {}) }),
    );
  };

  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography component="h3" variant="h6">
          {R.title}
        </Typography>
        {partial ? (
          <Alert severity="warning" role="note">
            {R.partialNote}
          </Alert>
        ) : null}
        <Stack component="dl" spacing={0.5} sx={{ m: 0 }}>
          {facts.map(([label, value]) => (
            <Box key={label} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Typography component="dt" sx={{ fontWeight: 600 }}>
                {label}:
              </Typography>
              <Typography component="dd" sx={{ m: 0, fontFamily: label === R.digest ? 'monospace' : undefined, wordBreak: 'break-all' }}>
                {value}
              </Typography>
            </Box>
          ))}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Typography component="dt" sx={{ fontWeight: 600 }}>
              {R.verification}:
            </Typography>
            <Typography component="dd" sx={{ m: 0 }} aria-live="polite" role="status">
              {verification.data ? <AuditVerificationLine result={verification.data} /> : R.notVerified}
            </Typography>
          </Box>
        </Stack>

        {refresh.error ? <AuditErrorView error={refresh.error} /> : null}
        {download.error ? <AuditErrorView error={download.error} /> : null}
        {verification.error ? <AuditErrorView error={verification.error} /> : null}

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button
            variant="contained"
            disabled={!online || expired || download.pending}
            onClick={() => setWarningOpen(true)}
          >
            {download.pending ? R.downloading : R.download}
          </Button>
          <Button
            disabled={!online || !snapshot.manifest || verification.pending}
            onClick={runVerify}
          >
            {R.verifyNow}
          </Button>
          <Button
            disabled={!online || refresh.pending}
            onClick={() => void refresh.run(() => getAuditExport(snapshot.id, tenantId))}
          >
            {R.refresh}
          </Button>
          <Button onClick={onNewExport}>{AUDIT_EVIDENCE_COPY.exports.newExport}</Button>
        </Box>
      </Stack>
      <AuditEvidenceDownloadWarning
        open={warningOpen}
        purpose={snapshot.purpose}
        scopeLabel={scopeLabel}
        unavailable={!online || expired}
        onCancel={() => setWarningOpen(false)}
        onConfirm={() => {
          setWarningOpen(false);
          void download.run(() => requestAuditExportDownload(snapshot.id, tenantId));
        }}
      />
    </Paper>
  );
}
