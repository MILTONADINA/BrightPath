import { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  issueResearchDecision,
  type ResearchDefenceRecord,
  type ResearchExaminationDecision,
} from '@/lib/api/university/research-examination';
import { useExaminationSubmit } from './useExaminationSubmit';
import { LIMITS, nonBlank } from './examination-form';
import { ActChoiceField } from './ActChoiceField';
import { fetchActRecords } from '@/lib/api/university/research-acts';
import { ReasonListField, type ReasonEntry } from './ReasonListField';
import { reasonsComplete } from './ReasonListField.helpers';
import { ExaminationFailureAlert, ExaminationPendingAuthority, ExaminationStatusChip } from './ExaminationFeedback';

interface Props {
  school: string;
  projectId: string;
  online: boolean;
  /** The defence returned by the backend in this session, when there is one. */
  defence: ResearchDefenceRecord | null;
  onIssued: (decision: ResearchExaminationDecision) => void;
}

interface Body {
  defence_record_id: string;
  label: string;
  reasons: string[];
}

/**
 * FR-014 / US-77.7: the appointed examiner issues a reasoned decision on an
 * attended defence, using a label from the decision vocabulary version that the
 * backend bound to the defence. No vocabulary list is offered by the backend and
 * none is invented here: the label is checked against the bound version on
 * submit, and an unconfigured vocabulary keeps the decision pending.
 */
export function DecisionPanel({ school, projectId, online, defence, onIssued }: Props) {
  const [defenceId, setDefenceId] = useState(defence?.id ?? '');
  const [label, setLabel] = useState('');
  const [reasons, setReasons] = useState<ReasonEntry[]>([{ text: '', source_ref: '' }]);

  useEffect(() => {
    if (defence) setDefenceId(defence.id);
  }, [defence]);

  const send = useCallback(
    async (intentId: string, body: Body) => {
      const decision = await issueResearchDecision(projectId, { intent_id: intentId, ...body });
      onIssued(decision);
      return decision;
    },
    [projectId, onIssued],
  );
  const mutation = useExaminationSubmit<Body, ResearchExaminationDecision>(send);

  const boundDefence = defence && defence.id === defenceId ? defence : null;
  const notAttended = boundDefence !== null && boundDefence.attendance !== 'attended';
  const valid =
    defenceId !== '' && nonBlank(label, LIMITS.decisionLabel) && reasonsComplete(reasons, LIMITS.reason);
  const canSubmit = online && valid && !notAttended && !mutation.submitting && !mutation.locked;
  const issued = mutation.status === 'succeeded' ? mutation.result : null;

  return (
    <Box component="section" aria-labelledby="decision-heading">
      <Typography id="decision-heading" variant="h6" component="h2" gutterBottom>
        Examiner decision
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Only the currently appointed examiner can issue the decision, with reasons.
      </Typography>

      {notAttended && (
        <ExaminationPendingAuthority title="Pending: no attended defence">
          This defence is recorded as {boundDefence?.attendance === 'absent' ? 'absent' : 'attendance not recorded'}.
          No decision can be issued until an attended defence is recorded.
        </ExaminationPendingAuthority>
      )}

      <Stack spacing={2} sx={{ maxWidth: 640, mt: 2 }}>
        <ActChoiceField
          label="Defence record"
          noun="defence records"
          empty="No defence is recorded for this project."
          listKey={[school, projectId, 'defence']}
          fetchPage={(cursor) => fetchActRecords(school, projectId, 'defence', cursor)}
          value={defenceId}
          onPick={setDefenceId}
          disabled={mutation.locked}
        />
        <Box aria-live="polite">
          <Typography variant="body2">
            Decision vocabulary version:{' '}
            <strong>{boundDefence ? boundDefence.vocabulary_version : 'the version recorded with this defence'}</strong>
          </Typography>
        </Box>
        <TextField
          label="Decision (from the programme vocabulary)"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          inputProps={{ maxLength: LIMITS.decisionLabel }}
          helperText="Enter the decision exactly as it appears in the bound vocabulary version."
          disabled={mutation.locked}
          required
        />
        <ReasonListField
          reasons={reasons}
          onChange={setReasons}
          max={LIMITS.reasonsMax}
          textMax={LIMITS.reason}
          disabled={mutation.locked}
        />
        <Box>
          <Button
            variant="contained"
            disabled={!canSubmit}
            onClick={() =>
              void mutation.submit({
                defence_record_id: defenceId,
                label: label.trim(),
                reasons: reasons.map((reason) => reason.text.trim()),
              })
            }
          >
            Issue decision
          </Button>
        </Box>
      </Stack>

      <ExaminationFailureAlert failure={mutation.failure} onRetry={() => void mutation.retry()} retryDisabled={!online} />

      {issued && (
        <Box sx={{ mt: 2 }} aria-live="polite">
          <ExaminationStatusChip tone="complete" label={`Decision issued: ${issued.label}`} />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Vocabulary version {issued.vocabulary_version}. Decision id {issued.id}. A decision is not the research
            result; the graduate board issues the result separately.
          </Typography>
        </Box>
      )}
    </Box>
  );
}
