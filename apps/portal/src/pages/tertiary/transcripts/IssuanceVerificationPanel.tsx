/**
 * US-90.10 / FR-019 / FR-020: verification status from the server record (key state and
 * superseded_by, so old bytes stay verifiable after rotation or correction) and download
 * only through a short-lived, object-specific capability. The e-mail notice is shown as a
 * notice only: it never carries the transcript.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import DownloadIcon from '@mui/icons-material/Download';
import {
  useDownloadIssuedTranscript,
  useIntentId,
  useTranscriptIssuanceRecord,
} from '@/hooks/useTranscriptIssuance';
import { classifyTranscriptError } from './transcript-errors';
import { formatAsOf, verificationSummary } from './transcript-labels';
import { TranscriptStateAlert } from './TranscriptQueueStates';

interface Props {
  issuanceId: string;
  canRetrieve: boolean;
  disabled: boolean;
}

export function IssuanceVerificationPanel({ issuanceId, canRetrieve, disabled }: Props) {
  const record = useTranscriptIssuanceRecord(issuanceId);
  const download = useDownloadIssuedTranscript(issuanceId);
  const { intentFor, rotate } = useIntentId();

  if (record.isLoading) return <Skeleton variant="rounded" height={64} />;
  if (record.isError) {
    return <TranscriptStateAlert error={classifyTranscriptError(record.error)} onRetry={() => void record.refetch()} />;
  }
  if (!record.data) return null;

  const summary = verificationSummary(record.data);
  const startDownload = () => {
    const intent = intentFor(`download:${issuanceId}`);
    download.mutate(intent, { onSettled: (_data, error) => {
      // A response (success or replay) closes this intent; a network failure keeps it.
      if (!error || classifyTranscriptError(error).kind !== 'offline') rotate();
    } });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} data-testid="issuance-verification">
      <Alert severity={summary.tone} role="status">
        <AlertTitle>Verification</AlertTitle>
        {summary.text}
      </Alert>
      {record.data.supersedes && (
        <Typography variant="body2">Supersedes issuance {record.data.supersedes}.</Typography>
      )}
      {canRetrieve && (
        <Box>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={startDownload}
            disabled={disabled || download.isPending}
          >
            Download through a short-lived link
          </Button>
        </Box>
      )}
      {download.data && !download.data.downloaded && (
        <Alert severity="warning">
          That download link was already used. Start the download again for a new short-lived link.
        </Alert>
      )}
      {download.data?.downloaded && (
        <Typography variant="body2" data-testid="issuance-capability-expiry">
          Downloaded with a single-purpose link for this issuance only (valid until{' '}
          {formatAsOf(download.data.expires_at)}).
        </Typography>
      )}
      {download.data?.email_notice && (
        <Alert severity="info" data-testid="issuance-email-notice">
          <AlertTitle>E-mail notice (no attachment)</AlertTitle>
          {download.data.email_notice.body}
        </Alert>
      )}
      {download.isError && <TranscriptStateAlert error={classifyTranscriptError(download.error)} />}
    </Box>
  );
}
