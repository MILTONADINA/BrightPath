import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import type { useApproveExeat } from '@/hooks/useBoarding';
import { exeatRefusalCode, fetchCustodySnapshot } from '@/lib/api/boarding/exeats';

interface ApproveExeatDialogProps {
  exeat: { id: string };
  approve: Pick<ReturnType<typeof useApproveExeat>, 'mutate' | 'isPending'>;
  onClose: () => void;
}

/**
 * Staff approval of a leave request against the custody snapshot the approver
 * reviewed (BP-BOARDING-LEAVE-APPROVE-001). Mounted once per attempt: the intent
 * id is created on open, reused on retry, and replaced only after a CUSTODY_CHANGED
 * refusal (a definitive result). Closing the dialog drops it.
 */
export function ApproveExeatDialog({ exeat, approve, onClose }: ApproveExeatDialogProps) {
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const [notice, setNotice] = useState<string | null>(null);
  const snapshotQuery = useQuery({
    queryKey: ['exeat-custody-snapshot', exeat.id],
    queryFn: () => fetchCustodySnapshot(exeat.id),
    staleTime: 0,
  });
  const snapshot = snapshotQuery.data;

  const submit = () => {
    if (!snapshot) return;
    setNotice(null);
    approve.mutate(
      { id: exeat.id, custodySnapshotRef: snapshot.custody_snapshot_ref, intentId },
      {
        onSuccess: () => onClose(),
        onError: (error) => {
          if (exeatRefusalCode(error) !== 'CUSTODY_CHANGED') return;
          setNotice('custody changed — review again');
          setIntentId(crypto.randomUUID());
          void snapshotQuery.refetch();
        },
      }
    );
  };

  return (
    <Dialog open onClose={approve.isPending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Approve leave request</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>
          Approval uses the custody facts below. If custody changes before you approve, the snapshot
          is reloaded and you review it again.
        </Typography>
        {snapshotQuery.isPending && (
          <CircularProgress size={24} aria-label="Loading custody snapshot" />
        )}
        {snapshotQuery.isError && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void snapshotQuery.refetch()}>
                Retry
              </Button>
            }
          >
            Could not load the custody snapshot
          </Alert>
        )}
        {snapshot && (
          <>
            <Typography variant="subtitle2">Guardians linked: {snapshot.guardian_count}</Typography>
            <ul>
              {snapshot.guardian_links.map((link, index) => (
                <li key={`${link.relationship}-${index}`}>
                  {link.relationship} · pickup {link.can_pickup ? 'allowed' : 'not allowed'} ·
                  custody rights {link.custody_rights_recorded ? 'recorded' : 'not recorded'}
                </li>
              ))}
            </ul>
          </>
        )}
        {notice && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {notice}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={approve.isPending}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={!snapshot || approve.isPending}>
          Approve
        </Button>
      </DialogActions>
    </Dialog>
  );
}
