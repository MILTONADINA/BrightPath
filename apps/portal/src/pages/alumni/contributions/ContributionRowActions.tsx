/**
 * Per-row contribution actions (feature 44). An action the backend would
 * refuse for this row is ABSENT, never disabled-with-hint; staff gating is
 * applied by the caller (deny-by-default, OWNER-GRANT-001 undecided).
 */
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ContributionItem } from '@/lib/api/alumni-contributions';
import { isLegacyUnverified, type ContributionTab } from './contribution-labels';
import { TARGET_SX } from './ContributionDialogShell';

export type ContributionAction = 'offer' | 'accept' | 'complete' | 'correct' | 'attach';

const ACTION_LABELS: Record<ContributionAction, string> = {
  offer: 'New offer from this alumnus',
  accept: 'Accept goods',
  complete: 'Confirm custody',
  correct: 'Correct acceptance',
  attach: 'Attach settlement',
};

/** Pure: the actions the backend lifecycle admits for this row. */
export function availableRowActions(item: ContributionItem, tab: ContributionTab): ContributionAction[] {
  const hasRelationship = item.relationship_version_id !== null;
  if (tab === 'money') {
    return isLegacyUnverified(item) && hasRelationship ? ['attach'] : [];
  }
  const actions: ContributionAction[] = [];
  if (tab === 'goods') {
    if (item.state === 'OFFERED' && hasRelationship) actions.push('accept');
    if (item.state === 'ACCEPTED') actions.push('complete');
    if (['ACCEPTED', 'CUSTODY_CONFIRMED', 'CORRECTED'].includes(item.state)) actions.push('correct');
  }
  // TODO(open-question): no backend operation schedules or completes an
  // engagement (service) contribution yet, so service rows offer no transition.
  // A new offer reuses this record's relationship version; the backend checks
  // that it is still current and refuses a stale one (409 relationship_stale).
  if (hasRelationship) actions.push('offer');
  return actions;
}

export function actionTriggerId(action: ContributionAction, itemId: string): string {
  return `contribution-action-${action}-${itemId}`;
}

export function ContributionRowActions({
  item,
  tab,
  onAction,
}: {
  item: ContributionItem;
  tab: ContributionTab;
  onAction: (action: ContributionAction, item: ContributionItem) => void;
}) {
  const actions = availableRowActions(item, tab);
  if (actions.length === 0) {
    if (tab === 'money' && isLegacyUnverified(item)) {
      return (
        <Typography variant="body2" color="text.secondary">
          A settlement can be attached once this alumnus has a verified relationship.
        </Typography>
      );
    }
    return null;
  }
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      {actions.map((action) => (
        <Button
          key={action}
          id={actionTriggerId(action, item.id)}
          variant={action === 'offer' ? 'text' : 'outlined'}
          size="medium"
          onClick={() => onAction(action, item)}
          sx={{ ...TARGET_SX, textAlign: 'start' }}
        >
          {ACTION_LABELS[action]}
        </Button>
      ))}
    </Stack>
  );
}
