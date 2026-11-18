/**
 * Reviewer decision form (feature 84, FR-002, FR-003). Reason is required, the
 * outcome is explicit, the reviewer ticks the exact evidence they reviewed,
 * and a plain-language notice preview is shown. A conflict blocks the form,
 * missing criteria blocks it, and it is disabled while offline (the portal
 * admits no replay queue). Keyboard-only operable: native form controls only.
 */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  DECISION_OUTCOMES,
  admissionsKeys,
  newIntentId,
  recordDecision,
  refusalMessage,
  type DecisionOutcome,
  type ReviewerPacket,
} from './admissions-api';

const OUTCOME_LABEL: Record<DecisionOutcome, string> = {
  OFFER: 'Offer a place',
  WAITLIST: 'Place on the waitlist',
  REQUEST_EVIDENCE: 'Request more evidence',
  REFUSE: 'Refuse',
};

/** Minimum-disclosure notice wording: outcome and next step only, no evidence detail. */
const NOTICE_PREVIEW: Record<DecisionOutcome, string> = {
  OFFER:
    'You have been offered a place on this programme. Please respond before the offer expires. You may ask for a correction or appeal within the appeal window.',
  WAITLIST:
    'Your application has been placed on the waitlist. If a place is released, you will receive a time-limited offer. You may appeal within the appeal window.',
  REQUEST_EVIDENCE:
    'We need more evidence before we can decide on your application. Please provide the requested documents.',
  REFUSE:
    'Your application was not successful. The reason is given below. You may appeal within the appeal window.',
};

const REASON_MAX = 2000;

interface Props {
  organizationId: string;
  packet: ReviewerPacket;
}

export function DecisionForm({ organizationId, packet }: Props) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<DecisionOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Kept across a failed attempt so a retry can never record the decision twice.
  const [intentId, setIntentId] = useState(newIntentId);

  const save = useMutation({
    mutationFn: () =>
      recordDecision(packet.id, {
        organization_id: organizationId,
        intent_id: intentId,
        base_version: packet.version,
        outcome: outcome as DecisionOutcome,
        reason: reason.trim(),
        criteria_version_id: packet.criteria_version_id as string,
        reviewed_evidence_ids: reviewed,
      }),
    onSuccess: () => {
      setIntentId(newIntentId());
      setServerError(null);
      setNotice('Decision recorded.');
      setOutcome('');
      setReason('');
      setReviewed([]);
      void queryClient.invalidateQueries({ queryKey: admissionsKeys.all });
    },
    onError: (error) => {
      setNotice(null);
      setServerError(refusalMessage(error));
    },
  });

  if (packet.reviewer_conflicted) {
    return (
      <Alert severity="warning" role="alert">
        You have a conflict of interest on this application, so you cannot see its evidence or
        decide it. Another reviewer must make this decision.
      </Alert>
    );
  }
  if (!packet.criteria_version_id) {
    return (
      <Alert severity="warning" role="alert">
        The school has not approved programme criteria. No decision can be recorded yet.
      </Alert>
    );
  }

  const toggle = (id: string) =>
    setReviewed((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const found: Record<string, string> = {};
    if (!outcome) found.outcome = 'Choose an outcome.';
    if (!reason.trim()) found.reason = 'A reason is required.';
    if (reviewed.length === 0) found.evidence = 'Tick the evidence you reviewed.';
    setErrors(found);
    if (Object.keys(found).length > 0 || !online) return;
    save.mutate();
  };

  const disabled = !online || save.isPending;

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Box component="form" noValidate onSubmit={handleSubmit} aria-label="Admission decision">
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">
            Record decision
          </Typography>
          {!online && (
            <Alert severity="info" role="status">
              You are offline. Decisions can only be recorded online. Nothing was saved.
            </Alert>
          )}
          <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
            <FormLabel component="legend">Evidence reviewed</FormLabel>
            <FormGroup>
              {packet.evidence.map((item) => (
                <FormControlLabel
                  key={item.evidence_id}
                  control={
                    <Checkbox
                      disabled={disabled}
                      checked={reviewed.includes(item.evidence_id)}
                      onChange={() => toggle(item.evidence_id)}
                    />
                  }
                  label={`${item.kind} (${item.evidence_id})`}
                />
              ))}
            </FormGroup>
            {errors.evidence && <FormHelperText error>{errors.evidence}</FormHelperText>}
          </Box>
          <TextField
            select
            required
            label="Outcome"
            value={outcome}
            disabled={disabled}
            onChange={(e) => setOutcome(e.target.value as DecisionOutcome)}
            error={Boolean(errors.outcome)}
            helperText={errors.outcome}
          >
            {DECISION_OUTCOMES.map((o) => (
              <MenuItem key={o} value={o}>
                {OUTCOME_LABEL[o]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            required
            multiline
            minRows={3}
            label="Reason"
            value={reason}
            disabled={disabled}
            onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
            error={Boolean(errors.reason)}
            helperText={errors.reason ?? `${reason.length}/${REASON_MAX}`}
          />
          {outcome && (
            <Box aria-label="Notice preview" sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
              <Typography variant="subtitle2" component="h3">
                Notice preview
              </Typography>
              <Typography variant="body2">{NOTICE_PREVIEW[outcome]}</Typography>
              {outcome === 'REFUSE' && reason.trim() && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  Reason: {reason.trim()}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary">
                Preview only. The official notice and its appeal date are set by the school policy
                when the decision is recorded.
              </Typography>
            </Box>
          )}
          {serverError && (
            <Alert severity="error" role="alert">
              {serverError}
            </Alert>
          )}
          {notice && (
            <Alert severity="success" role="status">
              {notice}
            </Alert>
          )}
          <Box>
            <Button type="submit" variant="contained" disabled={disabled}>
              {save.isPending ? 'Recording…' : 'Record decision'}
            </Button>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}
