import type { ContributionItem } from '@/lib/api/alumni-contributions';
import { isLegacyUnverified, type ContributionTab } from './contribution-labels';
import type { ContributionAction } from './ContributionRowActions';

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
