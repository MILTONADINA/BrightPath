/**
 * Appeal (FR-003): the affected participant sees a safe summary of the
 * moderation decision (what kind of decision and when) and may appeal it.
 * The summary never includes the moderator's reason, evidence or any
 * safeguarding detail; those never reach this page.
 *
 * The summary renders only when the server returns `moderation` on the
 * contribution (the server returns it only to the author and moderators).
 * The appeal control needs BOTH the exact appeal capability in the server's
 * grant list AND `moderation.appealable === true`; anything missing keeps it
 * disabled (deny by default).
 */

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { format } from 'date-fns';
import type { LmsContributionView } from '@/lib/api/lms/discussion';
import { can, LMS_DISCUSSION_CAP, type DiscussionGrants } from './discussionGrants';
import { ReasonDialog, type ReasonDialogValues } from './ReasonDialog';
import { useDiscussionActionDialog } from './useDiscussionActionDialog';

export interface AppealPanelProps {
  topicId: string;
  item: LmsContributionView;
  grants: DiscussionGrants;
  offline: boolean;
  announce: (message: string) => void;
}

const DECISION_LABEL: Record<string, string> = {
  quarantine: 'quarantined this contribution',
  block: 'blocked your participation in this thread',
};

const STORED = [
  'Your account as the appellant and the time the server recorded the appeal',
  'The decision you are appealing and the version it applied to',
  'Your reason and, if given, the evidence reference',
];

function safeDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : format(d, 'd MMM yyyy, HH:mm');
}

export function AppealPanel({ topicId, item, grants, offline, announce }: AppealPanelProps) {
  const dialog = useDiscussionActionDialog(topicId, announce);
  const decision = item.moderation;
  if (!decision) return null;

  const version =
    decision.operation === 'block' ? (item.participant_version ?? null) : item.version;
  const mayAppeal = can(grants, LMS_DISCUSSION_CAP.APPEAL) && decision.appealable === true;
  const label = DECISION_LABEL[decision.operation] ?? 'made a moderation decision about this contribution';
  const when = safeDate(decision.recorded_at);

  const submit = (values: ReasonDialogValues) => {
    if (!dialog.active) return;
    dialog.submit(
      {
        operation: 'appeal',
        targetId: decision.transition_id,
        input: {
          base_version: dialog.active.baseVersion,
          reason: values.reason,
          evidence_ref: values.evidenceRef,
        },
      },
      () => 'Appeal recorded.',
    );
  };

  return (
    <Box sx={{ mt: 1 }}>
      <Alert severity="info" variant="outlined">
        <AlertTitle>Moderation decision</AlertTitle>
        A moderator {label}{when ? ` on ${when}` : ''}. The reason and any evidence are not shown here.
        {decision.state === 'appealed' && (
          <Box component="p" sx={{ mt: 1, mb: 0 }}>
            An appeal of this decision is under review.
          </Box>
        )}
        {mayAppeal && version !== null && (
          <Box sx={{ mt: 1 }}>
            <Button
              size="small"
              variant="outlined"
              disabled={offline}
              onClick={(e) => dialog.open('appeal', e.currentTarget, version)}
            >
              Appeal this decision
            </Button>
          </Box>
        )}
        {mayAppeal && version === null && (
          <Box component="p" sx={{ mt: 1, mb: 0 }}>
            Appeal is not available yet because the server did not return the version it needs.
          </Box>
        )}
      </Alert>
      {dialog.last && (
        <ReasonDialog
          open={!!dialog.active}
          title="Appeal this decision"
          actionLabel="Send appeal"
          stored={STORED}
          pending={dialog.pending}
          offline={offline}
          refusal={dialog.refusal}
          returnFocusRef={dialog.triggerRef}
          onSubmit={submit}
          onClose={dialog.close}
        />
      )}
    </Box>
  );
}
