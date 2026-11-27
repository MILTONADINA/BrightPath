/**
 * Per-row contribution actions (feature 44). An action the backend would
 * refuse for this row is ABSENT, never disabled-with-hint; staff gating is
 * applied by the caller (deny-by-default, OWNER-GRANT-001 undecided).
 *
 * Only the action valid for the row's family AND state is shown:
 * - money: attach a settlement to an unverified legacy claim;
 * - goods (in_kind): OFFERED -> accept; ACCEPTED -> confirm custody; correct;
 * - service (engagement): OFFERED -> schedule; SCHEDULED -> record evidenced
 *   completion (US-44.1). COMPLETED_EVIDENCED has no further transition.
 *
 * The two service actions open their dialogs here (the page dispatcher owns
 * the goods/money dialogs); focus returns to the triggering button, or to the
 * row when the button is gone after the state change, and the outcome is
 * announced in a polite live region.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ContributionItem } from '@/lib/api/alumni-contributions';
import { isLegacyUnverified, shortRef, type ContributionTab } from './contribution-labels';
import { TARGET_SX } from './ContributionDialogShell';
import { ScheduleEngagementDialog } from './ScheduleEngagementDialog';
import { CompleteEngagementDialog } from './CompleteEngagementDialog';

export type ContributionAction =
  | 'offer'
  | 'accept'
  | 'complete'
  | 'correct'
  | 'attach'
  | 'schedule'
  | 'complete_service';

/** Service actions whose dialogs this component owns. */
export type EngagementAction = Extract<ContributionAction, 'schedule' | 'complete_service'>;

export function isEngagementAction(action: ContributionAction): action is EngagementAction {
  return action === 'schedule' || action === 'complete_service';
}

const ACTION_LABELS: Record<ContributionAction, string> = {
  offer: 'New offer from this alumnus',
  accept: 'Accept goods',
  complete: 'Confirm custody',
  correct: 'Correct acceptance',
  attach: 'Attach settlement',
  schedule: 'Schedule service',
  complete_service: 'Record completed service',
};

/** Pure: the actions the backend lifecycle admits for this row. */
export function availableRowActions(item: ContributionItem, tab: ContributionTab): ContributionAction[] {
  const hasRelationship = item.relationship_version_id !== null;
  if (tab === 'money') {
    return isLegacyUnverified(item) && hasRelationship ? ['attach'] : [];
  }
  const actions: ContributionAction[] = [];
  if (tab === 'goods' && item.family === 'in_kind') {
    if (item.state === 'OFFERED' && hasRelationship) actions.push('accept');
    if (item.state === 'ACCEPTED') actions.push('complete');
    if (['ACCEPTED', 'CUSTODY_CONFIRMED', 'CORRECTED'].includes(item.state)) actions.push('correct');
  }
  // Every engagement transition re-binds the current relationship version, so
  // without one neither service action is offered.
  if (tab === 'service' && item.family === 'engagement' && hasRelationship) {
    if (item.state === 'OFFERED') actions.push('schedule');
    if (item.state === 'SCHEDULED') actions.push('complete_service');
  }
  // A new offer reuses this record's relationship version; the backend checks
  // that it is still current and refuses a stale one (409 relationship_stale).
  if (hasRelationship) actions.push('offer');
  return actions;
}

export function actionTriggerId(action: ContributionAction, itemId: string): string {
  return `contribution-action-${action}-${itemId}`;
}

/** Same id as ContributionTable's contributionRowId (kept local: no import cycle). */
function rowElementId(itemId: string): string {
  return `contribution-row-${itemId}`;
}

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
} as const;

export function ContributionRowActions({
  item,
  tab,
  onAction,
  alumniName,
}: {
  item: ContributionItem;
  tab: ContributionTab;
  onAction: (action: ContributionAction, item: ContributionItem) => void;
  /** Display name for the service dialogs; a short reference is used when absent. */
  alumniName?: string;
}) {
  const [open, setOpen] = useState<EngagementAction | null>(null);
  const [shown, setShown] = useState<EngagementAction | null>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const handleClick = (action: ContributionAction) => {
    if (isEngagementAction(action)) {
      setAnnouncement('');
      setDialogKey((key) => key + 1);
      setOpen(action);
      setShown(action);
      return;
    }
    onAction(action, item);
  };
  const handleClose = useCallback(() => setOpen(null), []);
  const handleExited = useCallback(() => {
    if (typeof document !== 'undefined' && shown) {
      const trigger = document.getElementById(actionTriggerId(shown, item.id));
      (trigger ?? document.getElementById(rowElementId(item.id)))?.focus();
    }
    setShown(null);
  }, [item.id, shown]);

  const actions = availableRowActions(item, tab);
  const name = alumniName ?? `Alumnus ${shortRef(item.alumni_id)}`;
  const dialogProps = {
    open: open !== null,
    item,
    alumniName: name,
    onClose: handleClose,
    onExited: handleExited,
    onDone: setAnnouncement,
  };

  return (
    <>
      {tab === 'service' && (
        // Present before any change so the outcome is announced (service rows only).
        <Box role="status" aria-live="polite" sx={VISUALLY_HIDDEN} data-testid={`contribution-row-live-${item.id}`}>
          {announcement}
        </Box>
      )}
      {announcement && (
        <Typography variant="body2" color="success.main" role="none" sx={{ mb: 1 }}>
          {announcement}
        </Typography>
      )}
      {actions.length === 0 && tab === 'money' && isLegacyUnverified(item) && (
        <Typography variant="body2" color="text.secondary">
          A settlement can be attached once this alumnus has a verified relationship.
        </Typography>
      )}
      {actions.length > 0 && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {actions.map((action) => (
            <Button
              key={action}
              id={actionTriggerId(action, item.id)}
              variant={action === 'offer' ? 'text' : 'outlined'}
              size="medium"
              onClick={() => handleClick(action)}
              sx={{ ...TARGET_SX, textAlign: 'start' }}
            >
              {ACTION_LABELS[action]}
            </Button>
          ))}
        </Stack>
      )}
      {shown === 'schedule' && <ScheduleEngagementDialog key={dialogKey} {...dialogProps} />}
      {shown === 'complete_service' && <CompleteEngagementDialog key={dialogKey} {...dialogProps} />}
    </>
  );
}
