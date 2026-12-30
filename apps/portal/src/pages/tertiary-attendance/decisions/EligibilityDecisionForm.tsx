/**
 * US-86.1 decision form: rule version, evidence list, required reason, notice
 * preview and appeal window. An override links to the version it supersedes
 * and needs an expiry. Submission is idempotent: the same key is reused for a
 * retry of an unchanged draft and replaced as soon as the draft changes.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import {
  newTertiaryIntentId,
  recordTertiaryEligibilityDecision,
  TERTIARY_ELIGIBILITY_STATES,
  type TertiaryEligibilityDecision,
  type TertiaryEligibilityState,
} from '@/lib/api/tertiary-attendance-decisions-api';
import type { TertiaryDecisionContext } from './decision-context';
import { AttendanceSummaryView } from './AttendanceSummaryPanel';
import { DecisionHistoryDialog } from './DecisionHistoryDialog';
import { EligibilityStateChip } from './EligibilityStateChip';
import { ELIGIBILITY_STATE_DISPLAY } from './EligibilityStateChip.helpers';
import {
  allowedKinds,
  buildDecisionInput,
  EMPTY_ELIGIBILITY_DRAFT,
  noticePreviewText,
  validateEligibilityDraft,
  type EligibilityDraft,
} from './eligibility-form-helper';
import { PanelEmpty, PanelError, PanelSkeleton } from './TertiaryPanelStates';
import { useDecisionChain } from './useDecisionChain';

const KIND_LABEL = { DECISION: 'Decision', OVERRIDE: 'Override', CORRECTION: 'Correction' };

export function EligibilityDecisionForm({ context }: { context: TertiaryDecisionContext }) {
  const queryClient = useQueryClient();
  const chain = useDecisionChain(context);
  const current = chain.current;
  const [draft, setDraft] = useState<EligibilityDraft>(EMPTY_ELIGIBILITY_DRAFT);
  const [touched, setTouched] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const intentRef = useRef<string>(newTertiaryIntentId());

  useEffect(() => {
    intentRef.current = newTertiaryIntentId();
    setDraft((d) => ({ ...d, kind: allowedKinds(current)[0] }));
  }, [current]);

  const mutation = useMutation({
    mutationFn: (input: NonNullable<ReturnType<typeof buildDecisionInput>>) =>
      recordTertiaryEligibilityDecision(intentRef.current, input),
    onSuccess: () => {
      intentRef.current = newTertiaryIntentId();
      setDraft(EMPTY_ELIGIBILITY_DRAFT);
      setTouched(false);
      void queryClient.invalidateQueries({ queryKey: ['tertiary-attendance'] });
    },
  });

  const change = <K extends keyof EligibilityDraft>(key: K, value: EligibilityDraft[K]) => {
    intentRef.current = newTertiaryIntentId(); // a changed draft is a new intent
    mutation.reset();
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const errors = validateEligibilityDraft(draft, current);
  const input = buildDecisionInput(draft, context, chain.projection.data, current);
  const show = (key: keyof EligibilityDraft) => (touched ? errors[key] : undefined);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length > 0 || !input) return;
    mutation.mutate(input);
  };

  return (
    <Box component="section" aria-labelledby="tertiary-decision-heading">
      <Typography id="tertiary-decision-heading" variant="h6" component="h2" gutterBottom>
        Eligibility decision
      </Typography>
      {!context.cohortId || context.examVersion === null || !context.learnerId || !context.examRef || !context.ruleId ? (
        <PanelEmpty
          text="Choose the learner, cohort, exam version and rule version"
          hint="A decision is recorded only against an exact exam version and an approved rule version."
        />
      ) : chain.isPending ? (
        <PanelSkeleton label="decision evidence" rows={4} />
      ) : chain.error ? (
        <PanelError error={chain.error} onRetry={chain.reload} />
      ) : !chain.ready || !chain.projection.data ? (
        <PanelSkeleton label="decision evidence" rows={2} />
      ) : (
        <Stack spacing={2} component="form" onSubmit={submit} noValidate aria-label="Record eligibility decision">
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" component="h3">Evidence</Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>Rule version: {context.ruleId}</Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              Exam {context.examRef} version {context.examVersion}
            </Typography>
            <AttendanceSummaryView projection={chain.projection.data} />
          </Paper>

          {current ? (
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography variant="body2">Current version v{current.version_no}:</Typography>
              <EligibilityStateChip state={current.state} />
              <Button size="small" onClick={() => setHistoryOpen(true)} sx={{ minHeight: 44 }}>
                View history
              </Button>
            </Stack>
          ) : (
            <PanelEmpty hint="This will be the first version of the decision." />
          )}

          <TextField
            select
            label="Kind"
            value={draft.kind}
            onChange={(e) => change('kind', e.target.value as EligibilityDraft['kind'])}
            error={Boolean(show('kind'))}
            helperText={show('kind') ?? (current ? `Links to v${current.version_no} as the version it supersedes.` : ' ')}
          >
            {allowedKinds(current).map((k) => (
              <MenuItem key={k} value={k}>{KIND_LABEL[k]}</MenuItem>
            ))}
          </TextField>

          <TextField
            select
            required
            label="Decision state"
            value={draft.state}
            onChange={(e) => change('state', e.target.value as TertiaryEligibilityState)}
            error={Boolean(show('state'))}
            helperText={show('state') ?? (draft.state ? ELIGIBILITY_STATE_DISPLAY[draft.state].description : ' ')}
          >
            {TERTIARY_ELIGIBILITY_STATES.map((s) => (
              <MenuItem key={s} value={s}>{ELIGIBILITY_STATE_DISPLAY[s].label}</MenuItem>
            ))}
          </TextField>

          <TextField
            required
            multiline
            minRows={3}
            label="Reason"
            value={draft.reason}
            onChange={(e) => change('reason', e.target.value)}
            error={Boolean(show('reason'))}
            helperText={show('reason') ?? 'Explain the decision in plain words. The learner sees this reason.'}
          />

          <TextField
            label="Notice reference (optional)"
            value={draft.noticeReference}
            onChange={(e) => change('noticeReference', e.target.value)}
            error={Boolean(show('noticeReference'))}
            helperText={show('noticeReference') ?? ' '}
          />

          <TextField
            type="datetime-local"
            label="Appeal window ends"
            value={draft.appealWindowEnds}
            onChange={(e) => change('appealWindowEnds', e.target.value)}
            error={Boolean(show('appealWindowEnds'))}
            helperText={show('appealWindowEnds') ?? ' '}
            slotProps={{ inputLabel: { shrink: true } }}
          />

          {draft.kind === 'OVERRIDE' && (
            <TextField
              required
              type="datetime-local"
              label="Override expires"
              value={draft.overrideExpires}
              onChange={(e) => change('overrideExpires', e.target.value)}
              error={Boolean(show('overrideExpires'))}
              helperText={show('overrideExpires') ?? 'An override always ends. Choose when.'}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          )}

          <Paper variant="outlined" sx={{ p: 2 }} aria-label="Notice preview">
            <Typography variant="subtitle1" component="h3">Notice preview</Typography>
            <Typography variant="body2" data-testid="notice-preview">{noticePreviewText(draft)}</Typography>
          </Paper>

          {mutation.isError && <PanelError error={mutation.error} onRetry={chain.reload} />}
          {mutation.isSuccess && (
            <Alert severity="success" icon={<CheckCircleOutline />} data-testid="decision-recorded">
              Recorded as version v{(mutation.data as TertiaryEligibilityDecision).version_no}.
            </Alert>
          )}

          <Box>
            <Button type="submit" variant="contained" disabled={mutation.isPending} sx={{ minHeight: 44 }}>
              {mutation.isPending ? 'Recording…' : 'Record decision'}
            </Button>
          </Box>
          <DecisionHistoryDialog
            decisionId={chain.decisionId}
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
          />
        </Stack>
      )}
    </Box>
  );
}
