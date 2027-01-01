/**
 * features/feature-09 US-09.2. One case: minimum projection (no content, only
 * a digest), step history, conflict banner, and the step forms. A form renders
 * only when the caller holds its capability AND the case state allows the
 * step; a form not permitted is absent, never disabled-with-hint.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { errorCode, isDenied } from '@/lib/api/comm-safety';
import {
  decideCase,
  fetchModerationCase,
  latestDecisionId,
  resolveAppeal,
  triageCase,
} from '@/lib/api/comm-moderation';
import type { CommCapabilityState } from '@/components/communication-safety/hooks';
import { CONFLICT_CODES } from '@/components/communication-safety/errorMessages';
import {
  DeniedState,
  ErrorStateBox,
  LoadingState,
} from '@/components/communication-safety/SafetyStates';
import { ModerationStepForm } from './ModerationStepForm';
import { ModerationRestrictForm } from './ModerationRestrictForm';
import { ModerationRestoreForm } from './ModerationRestoreForm';
import { STATE_LABELS, humanize } from './moderationLabels';

export const CONFLICT_COPY = 'This case was passed to another reviewer because of a conflict.';

export interface ModerationCaseDetailProps {
  reportId: string;
  caps: CommCapabilityState;
  online: boolean;
}

export function ModerationCaseDetail({ reportId, caps, online }: ModerationCaseDetailProps) {
  const queryClient = useQueryClient();
  const [conflicted, setConflicted] = useState(false);
  const query = useQuery({
    queryKey: ['moderation-case', reportId],
    queryFn: () => fetchModerationCase(reportId),
    retry: false,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['moderation-case', reportId] });
    void queryClient.invalidateQueries({ queryKey: ['moderation-cases'] });
  };
  const onError = (error: unknown) => {
    const code = errorCode(error);
    if (code && CONFLICT_CODES.has(code)) setConflicted(true);
    if (code === 'MODERATION_CASE_CHANGED') refresh();
  };

  if (query.isLoading) return <LoadingState label="Loading case…" />;
  if (query.error) {
    const code = errorCode(query.error);
    if (code && CONFLICT_CODES.has(code)) {
      return <Alert severity="info" role="status">{CONFLICT_COPY}</Alert>;
    }
    if (isDenied(query.error)) return <DeniedState />;
    return <ErrorStateBox error={query.error} title="Case unavailable" onRetry={() => void query.refetch()} />;
  }
  const kase = query.data;
  if (!kase) return null;

  const state = kase.state;
  const decisionId = latestDecisionId(kase.steps);
  const disabled = !online || conflicted;
  const reviewedVersion = kase.steps.reduce((max, s) => Math.max(max, s.seq), 0);
  const common = { disabled, onDone: refresh, onError };

  return (
    <Box component="section" aria-labelledby={`case-${reportId}-title`}>
      <Typography id={`case-${reportId}-title`} component="h2" variant="h6" sx={{ mb: 1 }}>
        Case
      </Typography>
      {conflicted && (
        <Alert severity="info" role="status" aria-live="polite" sx={{ mb: 2 }}>
          {CONFLICT_COPY}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Chip label={`Stage: ${STATE_LABELS[state] ?? humanize(state)}`} />
        <Chip label={`Purpose: ${humanize(kase.purpose)}`} variant="outlined" />
        <Chip label={`Reason: ${humanize(kase.reason_code)}`} variant="outlined" />
      </Box>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary', overflowWrap: 'anywhere' }}>
        Evidence fingerprint: <bdi>{kase.evidence_digest}</bdi>. The reported content is not shown here.
      </Typography>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        History
      </Typography>
      {kase.steps.length === 0 ? (
        <Typography variant="body2" sx={{ mb: 2 }}>No steps yet. A report is not a finding.</Typography>
      ) : (
        <List dense sx={{ mb: 2 }}>
          {kase.steps.map((s) => (
            <ListItem key={s.id} disableGutters>
              <ListItemText
                primary={`${humanize(s.kind)}: ${humanize(s.outcome)}`}
                secondary={`${new Date(s.created_at).toLocaleString()} · ${s.reasons}`}
              />
            </ListItem>
          ))}
        </List>
      )}
      {!conflicted && (
        <>
          {caps.has('communication.moderation.triage') && state === 'reported' && (
            <ModerationStepForm
              heading="Triage"
              description="Triage decides whether the report goes on for a decision. It is not a finding."
              outcomeLabel="Triage result"
              options={[
                { value: 'accept', label: 'Accept for decision' },
                { value: 'decline', label: 'Decline and close' },
              ]}
              submitLabel="Record triage"
              submit={(input) => triageCase(reportId, input)}
              {...common}
            />
          )}
          {caps.has('communication.moderation.decide') && state === 'triaged' && (
            <ModerationStepForm
              heading="Decision"
              description="Record a reasoned decision. Reasons are required."
              outcomeLabel="Decision"
              options={[
                { value: 'violation', label: 'The rules were broken' },
                { value: 'no_violation', label: 'The rules were not broken' },
              ]}
              submitLabel="Record decision"
              submit={(input) => decideCase(reportId, input)}
              {...common}
            />
          )}
          {caps.has('communication.moderation.restrict') && state === 'decided_violation' && decisionId && (
            <ModerationRestrictForm decisionId={decisionId} reviewedVersion={reviewedVersion} {...common} />
          )}
          {caps.has('communication.moderation.appeal.resolve') && state === 'appealed' && (
            <ModerationStepForm
              heading="Appeal outcome"
              description="You must not have taken part in the original decision."
              outcomeLabel="Appeal outcome"
              options={[
                { value: 'upheld', label: 'Appeal upheld (the decision is reversed)' },
                { value: 'overturned', label: 'Appeal rejected (the decision stands)' },
              ]}
              submitLabel="Record appeal outcome"
              submit={(input) => resolveAppeal(reportId, { ...input, reviewed_version: reviewedVersion })}
              {...common}
            />
          )}
          {caps.has('communication.moderation.restore') && state === 'appeal_resolved' && decisionId && (
            <ModerationRestoreForm decisionId={decisionId} {...common} />
          )}
        </>
      )}
    </Box>
  );
}
