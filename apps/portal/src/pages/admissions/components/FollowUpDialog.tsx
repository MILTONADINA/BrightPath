/**
 * Record one authorized lead follow-up (FR-015, BP-LEAD-FOLLOWUP-001). Purpose
 * and channel are the lead's own approved ones (no new purpose or channel can
 * be chosen here); the disposition is recorded truthfully, including failures.
 * OPTED_OUT and WRONG_RECIPIENT refusals are shown; nothing implies consent.
 */
import { useCallback, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import {
  ADMISSIONS_LEAD_DISPOSITIONS,
  recordAdmissionsLeadFollowUp,
  type AdmissionsLeadChannel,
  type AdmissionsLeadDisposition,
  type AdmissionsLeadInboxItem,
  type RecordFollowUpBody,
} from '@/lib/api/admissions-api';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

const DISPOSITION_LABELS: Record<AdmissionsLeadDisposition, string> = {
  CONTACTED: 'Contacted',
  NO_ANSWER: 'No answer (failed)',
  PROVIDER_TIMEOUT: 'Provider timed out (failed)',
  WRONG_RECIPIENT: 'Wrong recipient (failed; closes the lead)',
  OPT_OUT: 'Contact opted out (closes the lead)',
  APPROVED_FOR_APPLICATION: 'Approved for an application',
  NOT_PURSUED: 'Not pursued (closes the lead)',
};

export function FollowUpDialog({
  lead, organizationId, ownerId, open, onClose, onSaved,
}: {
  lead: AdmissionsLeadInboxItem;
  organizationId: string;
  ownerId: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [disposition, setDisposition] = useState<AdmissionsLeadDisposition | ''>('');
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<RecordFollowUpBody, 'intent_id' | 'organization_id'>) =>
      recordAdmissionsLeadFollowUp(lead.id, { ...body, intent_id: intentId, organization_id: organizationId }),
    [lead.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);

  const submit = async () => {
    setTouched(true);
    if (!disposition) return;
    const saved = await intent.submit({
      purpose: lead.purpose,
      channel: lead.channel as AdmissionsLeadChannel,
      disposition,
      assigned_owner_id: ownerId,
    });
    if (saved) onSaved();
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="admissions-followup-title" fullWidth maxWidth="sm">
      <DialogTitle id="admissions-followup-title">Record follow-up</DialogTitle>
      <DialogContent>
        <Typography sx={{ overflowWrap: 'anywhere' }}>Lead: {lead.contact_name}</Typography>
        <Typography>Purpose: {lead.purpose}</Typography>
        <Typography>Channel: {lead.channel}</Typography>
        <Typography sx={{ mb: 2, overflowWrap: 'anywhere' }}>Assigned owner: {ownerId}</Typography>
        <FormControl required error={touched && !disposition}>
          <FormLabel id="admissions-followup-disposition">What happened</FormLabel>
          <RadioGroup
            aria-labelledby="admissions-followup-disposition"
            value={disposition}
            onChange={(e) => setDisposition(e.target.value as AdmissionsLeadDisposition)}
          >
            {ADMISSIONS_LEAD_DISPOSITIONS.map((d) => (
              <FormControlLabel key={d} value={d} control={<Radio />} label={DISPOSITION_LABELS[d]} />
            ))}
          </RadioGroup>
        </FormControl>
        <MutationOutcome
          status={intent.status}
          error={intent.error}
          successText={intent.result ? `Follow-up recorded: ${intent.result.disposition}. Lead is ${intent.result.lead_state}.` : 'Follow-up recorded.'}
          onRetry={() => void intent.retry().then((r) => r && onSaved())}
          onDiscard={intent.discard}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={admissionsTargetSx}>Close</Button>
        <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy} sx={admissionsTargetSx}>
          {intent.busy ? 'Saving…' : 'Record follow-up'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
