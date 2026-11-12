/**
 * US-87.10 supplementary, retake and deferred decisions. These are shown apart
 * from the mark and the publication, each with its own reason, notice and
 * appeal status, and are only ever recorded by an explicit staff action;
 * nothing here schedules a retake automatically.
 */
import { useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import GavelIcon from '@mui/icons-material/Gavel';
import {
  recordTertiaryExamResultDecision,
  TERTIARY_RESULT_DECISION_KINDS,
  type TertiaryExamApiError,
  type TertiaryExamResultDecision,
  type TertiaryResultDecisionKind,
} from '@/lib/api/tertiary-exams-results';
import { ExamErrorAlert } from './ExamScreenStates';
import { ResultsIntentButton } from './ResultsIntentButton';

const KIND_LABEL: Record<TertiaryResultDecisionKind, string> = {
  supplementary: 'Supplementary',
  retake: 'Retake',
  deferred: 'Deferred',
};

interface Props {
  versionId: string | null;
  decisions: TertiaryExamResultDecision[];
  onDecided: (decision: TertiaryExamResultDecision) => void;
}

export function ResultsDecisionPanel({ versionId, decisions, onDecided }: Props) {
  const [kind, setKind] = useState<TertiaryResultDecisionKind>('supplementary');
  const [reason, setReason] = useState('');
  const [noticeRef, setNoticeRef] = useState('');
  const [error, setError] = useState<TertiaryExamApiError | null>(null);

  return (
    <Box component="section" aria-label="Supplementary, retake and deferred decisions" sx={{ mt: 1 }}>
      <Typography variant="subtitle2" component="h4">
        Supplementary, retake and deferred decisions
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Recorded separately from the result. Never scheduled automatically.
      </Typography>
      {decisions.length > 0 && (
        <List dense>
          {decisions.map((d) => (
            <ListItem key={d.id} disableGutters>
              <Chip icon={<GavelIcon />} label={KIND_LABEL[d.decision_kind] ?? d.decision_kind} size="small" sx={{ mr: 1 }} />
              <ListItemText
                primary={`Reason: ${d.reason}`}
                secondary={`Notice: ${d.notice_ref} · Appeal: ${d.appeal_status}`}
              />
            </ListItem>
          ))}
        </List>
      )}
      {versionId === null ? (
        <Alert severity="info">A decision can be recorded only against a published result version.</Alert>
      ) : (
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
          <TextField
            select
            label="Decision"
            value={kind}
            onChange={(e) => setKind(e.target.value as TertiaryResultDecisionKind)}
            size="small"
            sx={{ minWidth: 160 }}
          >
            {TERTIARY_RESULT_DECISION_KINDS.map((k) => (
              <MenuItem key={k} value={k}>
                {KIND_LABEL[k]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            inputProps={{ maxLength: 500 }}
            required
            size="small"
          />
          <TextField
            label="Notice reference"
            value={noticeRef}
            onChange={(e) => setNoticeRef(e.target.value)}
            inputProps={{ maxLength: 200 }}
            required
            size="small"
          />
          <ResultsIntentButton
            variant="outlined"
            disabled={reason.trim() === '' || noticeRef.trim() === ''}
            busyLabel="Recording…"
            run={(intentId) =>
              recordTertiaryExamResultDecision(intentId, versionId, {
                decision_kind: kind,
                reason: reason.trim(),
                notice_ref: noticeRef.trim(),
              })
            }
            onDone={(decision) => {
              setError(null);
              setReason('');
              setNoticeRef('');
              onDecided(decision);
            }}
            onError={setError}
          >
            Record decision
          </ResultsIntentButton>
        </Stack>
      )}
      {error && <ExamErrorAlert error={error} />}
    </Box>
  );
}
