/**
 * Convert an approved lead into one application lineage (FR-014,
 * BP-LEAD-CONVERSION-IDENTITY-001). The body carries no identity field; a replay
 * returns the same lineage. No account, guardian or payer link, follow-up call
 * or marketing consent is created or implied.
 */
import { useCallback } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { convertAdmissionsLead, type AdmissionsLeadInboxItem } from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { ADMISSIONS_PATHS } from './ApplicationNav.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

export function ConvertLeadDialog({
  lead, organizationId, open, onClose, onSaved,
}: {
  lead: AdmissionsLeadInboxItem;
  organizationId: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const send = useCallback(
    (intentId: string, _body: { lead_id: string }) =>
      convertAdmissionsLead(lead.id, { intent_id: intentId, organization_id: organizationId }),
    [lead.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);
  const lineage = intent.result;

  const submit = async () => {
    const converted = await intent.submit({ lead_id: lead.id });
    if (converted) onSaved();
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="admissions-convert-title" fullWidth maxWidth="sm">
      <DialogTitle id="admissions-convert-title">Convert lead to an application</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ overflowWrap: 'anywhere' }}>
          Converting {lead.contact_name} creates one draft application. It creates no account, guardian or
          payer link, and no marketing consent.
        </DialogContentText>
        {lineage ? (
          <Typography role="status" sx={{ mt: 2, overflowWrap: 'anywhere' }} data-testid="admissions-lineage">
            {ADMISSIONS_MESSAGES.conversionLineage} Application{' '}
            <Link component={RouterLink} to={ADMISSIONS_PATHS.review(lineage.application_id)}>
              {lineage.application_id}
            </Link>{' '}
            ({lineage.application_state}).
          </Typography>
        ) : null}
        <MutationOutcome
          status={lineage ? 'idle' : intent.status}
          error={intent.error}
          onRetry={() => void intent.retry().then((r) => r && onSaved())}
          onDiscard={intent.discard}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={admissionsTargetSx}>Close</Button>
        {lineage ? null : (
          <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy} sx={admissionsTargetSx}>
            {intent.busy ? 'Converting…' : 'Convert'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
