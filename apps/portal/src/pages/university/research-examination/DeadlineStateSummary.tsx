import { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  fetchResearchDeadlineState,
  type ResearchDeadlineStateView,
} from '@/lib/api/university/research-examination';
import { toExaminationFailure, type ExaminationFailure } from './examination-errors';
import { ExaminationFailureAlert, ExaminationStatusChip, type ExaminationTone } from './ExaminationFeedback';

const STATE_TEXT: Record<string, { tone: ExaminationTone; label: string }> = {
  before_deadline: { tone: 'complete', label: 'Before the deadline' },
  on_deadline_day: { tone: 'pending', label: 'Deadline is today (school-local day)' },
  after_deadline: { tone: 'attention', label: 'After the deadline' },
};

export function deadlineLabel(view: ResearchDeadlineStateView): { tone: ExaminationTone; label: string } {
  if (view.state === null) return { tone: 'blocked', label: 'Deadline day could not be read' };
  return STATE_TEXT[view.state];
}

/** FR-023: the latest deadline compared on the school-local calendar day. */
export function DeadlineStateSummary({ projectId, online }: { projectId: string; online: boolean }) {
  const [view, setView] = useState<ResearchDeadlineStateView | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<ExaminationFailure | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      setView(await fetchResearchDeadlineState(projectId));
    } catch (error: unknown) {
      setView(null);
      setFailure(toExaminationFailure(error));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (online) void load();
    else setLoading(false);
  }, [load, online]);

  if (loading) {
    return (
      <Box role="status" aria-label="Loading deadline">
        <Skeleton variant="text" width={280} />
      </Box>
    );
  }
  if (failure?.kind === 'not_found') {
    return (
      <Typography variant="body2" color="text.secondary">
        No deadline is recorded for this project yet.
      </Typography>
    );
  }
  if (failure) return <ExaminationFailureAlert failure={failure} />;
  if (!view) return null;

  const label = deadlineLabel(view);
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
      <Typography variant="body2">Deadline (school-local day): {view.deadline_day}</Typography>
      <ExaminationStatusChip tone={label.tone} label={label.label} />
      {view.rule_review_required && (
        <ExaminationStatusChip tone="attention" label="Time zone rule changed: review this deadline" />
      )}
    </Stack>
  );
}
