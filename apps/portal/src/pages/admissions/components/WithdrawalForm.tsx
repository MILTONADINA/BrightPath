/**
 * Withdrawal (FR-009, BP-APPLICATION-WITHDRAW-001). Only the applicant or an
 * authorized representative may withdraw; the server derives the authority from
 * the principal and refuses anyone else. Repeats are idempotent; the spec names
 * no reason field, so none is collected. A keyboard-complete confirm dialog.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { withdrawAdmissionsApplication, type AdmissionsApplicationReadModel } from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { isAuthorityRefusal } from './admissions-errors';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

export function WithdrawalForm({
  app, organizationId, onSaved,
}: {
  app: AdmissionsApplicationReadModel;
  organizationId: string;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const send = useCallback(
    (intentId: string, _body: { application_id: string }) =>
      withdrawAdmissionsApplication(app.id, { intent_id: intentId, organization_id: organizationId }),
    [app.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);
  const confirm = async () => {
    setOpen(false);
    const saved = await intent.submit({ application_id: app.id });
    if (saved) onSaved();
  };
  const override = intent.error && isAuthorityRefusal(intent.error) ? ADMISSIONS_MESSAGES.withdrawNotAuthority : null;

  return (
    <Box component="section" aria-labelledby="admissions-withdraw-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-withdraw-heading" variant="h5" component="h2" gutterBottom>
        Withdraw application
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        {ADMISSIONS_MESSAGES.withdrawNotAuthority} Withdrawal keeps all lawful records.
      </Typography>
      {app.state === 'WITHDRAWN' ? (
        <Typography>This application is already withdrawn.</Typography>
      ) : (
        <Button variant="outlined" color="warning" onClick={() => setOpen(true)} disabled={intent.busy} sx={admissionsTargetSx}>
          Withdraw…
        </Button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby="admissions-withdraw-dialog-title">
        <DialogTitle id="admissions-withdraw-dialog-title">Withdraw this application?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The application stops here. Any held place is released. Records are kept. This cannot be undone here.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} autoFocus sx={admissionsTargetSx}>Cancel</Button>
          <Button onClick={() => { void confirm(); }} color="warning" sx={admissionsTargetSx}>Withdraw</Button>
        </DialogActions>
      </Dialog>
      <MutationOutcome
        status={intent.status}
        error={intent.error}
        overrideMessage={override}
        successText={intent.result ? `Withdrawn. Capacity: ${intent.result.capacity_outcome}.` : 'Withdrawn.'}
        onRetry={() => void intent.retry().then((r) => r && onSaved())}
        onDiscard={intent.discard}
      />
    </Box>
  );
}
