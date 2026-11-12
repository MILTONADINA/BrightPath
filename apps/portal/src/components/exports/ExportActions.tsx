import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  useCancelCohortExport,
  useDownloadCohortExport,
  useRevokeCohortExport,
} from '@/hooks/useCohortExports';
import { classifyCohortExportError } from '@/lib/cohort-exports/errors';
import { allowedCohortExportActions } from '@/lib/cohort-exports/state-labels';
import type { CohortExportJob } from '@/lib/cohort-exports/types';
import { ExportIrreversibilityNotice } from './ExportIrreversibilityNotice';

/**
 * US-52.2 / US-52.3 / FR-012 / FR-013 actions. Each action appears only when the state
 * allows it. Download goes only through POST /exports/:id/retrievals then the proxy
 * read, and the irreversibility notice is confirmed before the first retrieval. Revoke
 * is confirmed with the same notice: it stops future access only and never claims a
 * recall. Errors are typed and nothing is saved on error.
 */

export const REVOKE_CONFIRM_TEXT =
  'Revoking removes access so nobody new can download this export. It does not recall copies that were already downloaded, printed or shared.';

const TARGET = { minHeight: 24, minWidth: 24 } as const;

export function ExportActions({ job }: { job: CohortExportJob }) {
  const online = useOnlineStatus();
  const allowed = allowedCohortExportActions(job);
  const cancel = useCancelCohortExport(job.id);
  const revoke = useRevokeCohortExport(job.id);
  const download = useDownloadCohortExport(job);
  const [noticeAcknowledged, setNoticeAcknowledged] = useState(false);
  const [confirm, setConfirm] = useState<'download' | 'revoke' | null>(null);

  const startDownload = () => {
    if (!noticeAcknowledged) {
      setConfirm('download');
      return;
    }
    download.mutate();
  };

  const acceptDownloadNotice = () => {
    setNoticeAcknowledged(true);
    setConfirm(null);
    download.mutate();
  };

  const acceptRevoke = () => {
    setConfirm(null);
    revoke.mutate();
  };

  const failure = download.error ?? cancel.error ?? revoke.error;
  const error = failure ? classifyCohortExportError(failure, online) : null;
  const busy = cancel.isPending || revoke.isPending || download.isPending;

  if (!allowed.cancel && !allowed.download && !allowed.revoke && !error) return null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, my: 2 }}>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {allowed.download && (
          <Button variant="contained" onClick={startDownload} disabled={!online || busy} sx={TARGET}>
            {download.isPending ? 'Downloading…' : 'Download'}
          </Button>
        )}
        {allowed.cancel && (
          <Button variant="outlined" onClick={() => cancel.mutate()} disabled={!online || busy} sx={TARGET}>
            Cancel export
          </Button>
        )}
        {allowed.revoke && (
          <Button variant="outlined" color="error" onClick={() => setConfirm('revoke')} disabled={!online || busy} sx={TARGET}>
            Revoke access
          </Button>
        )}
      </Box>
      {download.isSuccess && (
        <Alert severity="success" role="status" aria-live="polite">
          The file was downloaded to this device.
        </Alert>
      )}
      {error && (
        <Alert severity="error" role="alert" data-testid="export-action-error">
          {error.message}
        </Alert>
      )}
      <Dialog open={confirm === 'download'} onClose={() => setConfirm(null)} aria-labelledby="export-download-title">
        <DialogTitle id="export-download-title">Download this export?</DialogTitle>
        <DialogContent>
          <ExportIrreversibilityNotice />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} sx={TARGET}>Back</Button>
          <Button variant="contained" onClick={acceptDownloadNotice} sx={TARGET}>
            I understand, download
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={confirm === 'revoke'} onClose={() => setConfirm(null)} aria-labelledby="export-revoke-title">
        <DialogTitle id="export-revoke-title">Revoke access to this export?</DialogTitle>
        <DialogContent>
          <DialogContentText>{REVOKE_CONFIRM_TEXT}</DialogContentText>
          <ExportIrreversibilityNotice />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} sx={TARGET}>Back</Button>
          <Button variant="contained" color="error" onClick={acceptRevoke} sx={TARGET}>
            Revoke future access
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default ExportActions;
