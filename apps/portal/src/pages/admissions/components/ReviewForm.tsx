/**
 * Record a conflict-checked review (FR-003). The reviewer must answer the
 * conflict declaration explicitly; a declared conflict is sent as declared and
 * the server refuses it, so no review is recorded.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import { recordAdmissionsReview, type AdmissionsReviewerPacket, type RecordReviewBody } from '@/lib/api/admissions-api';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { packetSourceVersions } from './PacketSummary.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

type ReviewState = 'IN_REVIEW' | 'READY_FOR_DECISION';

export function ReviewForm({
  packet, organizationId, onSaved,
}: {
  packet: AdmissionsReviewerPacket;
  organizationId: string;
  onSaved: () => void;
}) {
  const [state, setState] = useState<ReviewState>('IN_REVIEW');
  const [conflict, setConflict] = useState<'' | 'none' | 'declared'>('');
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<RecordReviewBody, 'intent_id' | 'organization_id'>) =>
      recordAdmissionsReview(packet.application_id, {
        ...body, intent_id: intentId, organization_id: organizationId,
      }),
    [packet.application_id, organizationId],
  );
  const intent = useAdmissionsIntent(send);

  const submit = async () => {
    setTouched(true);
    if (!conflict) return;
    const saved = await intent.submit({
      state,
      conflict_declaration: conflict === 'declared',
      source_versions: packetSourceVersions(packet),
    });
    if (saved) onSaved();
  };

  return (
    <Box component="section" aria-labelledby="admissions-review-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-review-heading" variant="h5" component="h2" gutterBottom>
        Record review
      </Typography>
      <FormControl sx={{ mb: 2 }}>
        <FormLabel id="admissions-review-state">Review state</FormLabel>
        <RadioGroup
          aria-labelledby="admissions-review-state"
          value={state}
          onChange={(e) => setState(e.target.value as ReviewState)}
        >
          <FormControlLabel value="IN_REVIEW" control={<Radio />} label="In review" />
          <FormControlLabel value="READY_FOR_DECISION" control={<Radio />} label="Ready for decision" />
        </RadioGroup>
      </FormControl>
      <FormControl error={touched && !conflict} required sx={{ mb: 2, display: 'block' }}>
        <FormLabel id="admissions-conflict">Conflict declaration</FormLabel>
        <RadioGroup
          aria-labelledby="admissions-conflict"
          aria-describedby="admissions-conflict-help"
          value={conflict}
          onChange={(e) => setConflict(e.target.value as 'none' | 'declared')}
        >
          <FormControlLabel value="none" control={<Radio />} label="I have no conflict with this applicant" />
          <FormControlLabel value="declared" control={<Radio />} label="I have a conflict with this applicant" />
        </RadioGroup>
        <FormHelperText id="admissions-conflict-help">
          {touched && !conflict ? 'Answer the conflict declaration.' : 'Required before any review is recorded.'}
        </FormHelperText>
      </FormControl>
      <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy} sx={admissionsTargetSx}>
        {intent.busy ? 'Saving…' : 'Record review'}
      </Button>
      <MutationOutcome
        status={intent.status}
        error={intent.error}
        successText="Review recorded."
        onRetry={() => void intent.retry().then((r) => r && onSaved())}
        onDiscard={intent.discard}
      />
    </Box>
  );
}
