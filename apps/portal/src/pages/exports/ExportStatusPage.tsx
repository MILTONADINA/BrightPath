import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { ExportActions } from '@/components/exports/ExportActions';
import { ExportDocumentStepper } from '@/components/exports/ExportDocumentStepper';
import { ExportIrreversibilityNotice } from '@/components/exports/ExportIrreversibilityNotice';
import { ExportPageState, exportPageStateFor } from '@/components/exports/ExportPageState';
import { ExportStateChip } from '@/components/exports/ExportStateChip';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useCohortExportStatus, useCohortExportsEnabled } from '@/hooks/useCohortExports';
import {
  COHORT_EXPORT_PURPOSE_LABELS,
  cohortExportStateLabel,
  formatCohortAsOf,
  formatCohortExportAge,
  isCohortExportCancelled,
} from '@/lib/cohort-exports/state-labels';
import type { CohortExportJob } from '@/lib/cohort-exports/types';

/**
 * BPB-API-COHORT-EXPORT US-52.2 export status page (/exports/:id). States Requested,
 * Preparing, Ready, Partly ready (limit reached), Failed, Expired, Access removed, with
 * the age in state; actions only when the state allows them; the official-document
 * stepper; status by text and aria-live. Renders nothing while the flag is off.
 */

export function partialExportCopy(job: Pick<CohortExportJob, 'truncation_evidence'>): string {
  const cap = job.truncation_evidence?.row_cap;
  return cap
    ? `This export is partly ready because it reached the limit of ${cap.toLocaleString()} rows.`
    : 'This export is partly ready because it reached its row limit.';
}

export function ExportStatusDetails({ job }: { job: CohortExportJob }) {
  const asOf = formatCohortAsOf(job.as_of);
  const expires = formatCohortAsOf(job.expires_at);
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="h5" component="h1">
          {COHORT_EXPORT_PURPOSE_LABELS[job.purpose]}
        </Typography>
        <ExportStateChip job={job} />
      </Box>
      <Typography role="status" aria-live="polite" data-testid="export-status-text" sx={{ mt: 1 }}>
        {`Status: ${cohortExportStateLabel(job)}${isCohortExportCancelled(job) ? ' (cancelled)' : ''}. In this state for ${formatCohortExportAge(job.state_age_seconds)}.`}
      </Typography>
      {asOf && <Typography variant="body2">{`Data as of ${asOf}`}</Typography>}
      {job.cohort_row_count !== null && (
        <Typography variant="body2">{`Rows in the frozen cohort: ${job.cohort_row_count.toLocaleString()}`}</Typography>
      )}
      {expires && <Typography variant="body2">{`Available until ${expires}`}</Typography>}
      {job.document_state && <ExportDocumentStepper documentState={job.document_state} />}
      {job.state === 'PARTIAL' && (
        <Alert severity="warning" sx={{ mt: 2 }} data-testid="export-partial">
          {partialExportCopy(job)}
        </Alert>
      )}
      {job.state === 'FAILED' && !isCohortExportCancelled(job) && (
        <Alert severity="error" sx={{ mt: 2 }}>
          This export failed. No file was produced. You can request a new export.
        </Alert>
      )}
      {job.state === 'EXPIRED' && (
        <Alert severity="info" sx={{ mt: 2 }}>This export has expired and can no longer be downloaded.</Alert>
      )}
      {job.state === 'REVOKED_FOR_FUTURE_ACCESS' && <ExportIrreversibilityNotice revoked />}
      <ExportActions job={job} />
    </Box>
  );
}

function ExportStatusContent({ id }: { id: string | undefined }) {
  const online = useOnlineStatus();
  const status = useCohortExportStatus(id);
  if (!online && !status.data) return <ExportPageState kind="offline" />;
  if (status.isLoading) return <ExportPageState kind="loading" />;
  if (status.isError || !status.data) {
    const kind = exportPageStateFor(status.error, online);
    return <ExportPageState kind={kind} error={status.error} onRetry={() => void status.refetch()} />;
  }
  return (
    <>
      {!online && <ExportPageState kind="offline" />}
      <ExportStatusDetails job={status.data} />
    </>
  );
}

export default function ExportStatusPage() {
  const { enabled } = useCohortExportsEnabled();
  const { id } = useParams<{ id: string }>();
  if (!enabled) return null;
  return (
    <Box component="section" sx={{ p: { xs: 2, md: 3 }, maxWidth: 960 }}>
      <Link component={RouterLink} to="/exports" sx={{ display: 'inline-block', minHeight: 24, mb: 2 }}>
        Back to exports
      </Link>
      <ExportStatusContent id={id} />
    </Box>
  );
}
