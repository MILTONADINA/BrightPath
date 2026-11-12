/**
 * Export snapshot summary with download and revoke (FR-020). States: ready,
 * download time passed, revoked. The server's disclosure text is shown as
 * sent; revoking asks for confirmation in an accessible dialog.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ExportRecord } from '@/lib/api/financial/finance-adjustments/types';
import { EXPORT_STATE_VIEW, type ExportViewState } from '../export-download-helper';
import { LoadingState, StatusLabel, ValueList } from './AdjustmentsStatus';

export function ExportSummary(props: {
  record: ExportRecord;
  state: ExportViewState;
  busy: 'download' | 'revoke' | null;
  online: boolean;
  onDownload: () => void;
  onRevoke: () => void;
}) {
  const { record, state } = props;
  const [confirming, setConfirming] = useState(false);
  const view = EXPORT_STATE_VIEW[state];
  const canAct = state === 'ready' && props.busy === null && props.online;
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" component="h2">Export snapshot</Typography>
      <StatusLabel tone={view.tone} label={view.label} />
      {record.replayed ? (
        <Alert severity="info" sx={{ my: 2 }}>This export was already generated earlier. You are seeing the existing one.</Alert>
      ) : null}
      <ValueList
        items={[
          ['Export ID', record.id],
          ['As of', record.as_of],
          ['Rows in the snapshot', String(record.row_count)],
          ['Cohort fingerprint', record.cohort_digest],
          ['Download available until', record.download_expires_at],
        ]}
      />
      <Alert severity="warning" sx={{ my: 2 }}>{record.disclosure}</Alert>
      {state === 'expired' ? (
        <Alert severity="info" sx={{ my: 2 }}>The download time has passed. Generate a new export if you still need the file.</Alert>
      ) : null}
      {state === 'revoked' ? (
        <Alert severity="info" sx={{ my: 2 }}>
          This export is revoked. No new downloads are possible. Files already downloaded cannot be recalled.
        </Alert>
      ) : null}
      {props.busy === 'download' ? <LoadingState label="Preparing the download." /> : null}
      {props.busy === 'revoke' ? <LoadingState label="Revoking the export." /> : null}
      <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
        <Button type="button" variant="contained" onClick={props.onDownload} disabled={!canAct}>
          Download snapshot (JSON)
        </Button>
        <Button type="button" variant="outlined" color="error" onClick={() => setConfirming(true)} disabled={!canAct}>
          Revoke export
        </Button>
      </Stack>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        aria-labelledby="export-revoke-title"
        aria-describedby="export-revoke-text"
      >
        <DialogTitle id="export-revoke-title">Revoke this export?</DialogTitle>
        <DialogContent>
          <DialogContentText id="export-revoke-text">
            Revoking stops new downloads of this export. Files that were already downloaded cannot be recalled.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button type="button" onClick={() => setConfirming(false)}>Cancel</Button>
          <Button
            type="button"
            color="error"
            variant="contained"
            onClick={() => {
              setConfirming(false);
              props.onRevoke();
            }}
          >
            Revoke
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
