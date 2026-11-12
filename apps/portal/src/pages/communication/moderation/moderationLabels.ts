/**
 * features/feature-09 US-09.2. Plain-language labels for moderation states and
 * the capability tabs. Each tab exists only for a capability the caller holds.
 */

import type { CommCapability } from '@/lib/api/comm-safety';

export const STATE_LABELS: Record<string, string> = {
  reported: 'Reported, waiting for triage',
  triaged: 'Triaged, waiting for a decision',
  closed: 'Closed',
  decided_violation: 'Decided: rules broken',
  restricted: 'Restricted',
  appealed: 'Appealed, waiting for review',
  appeal_resolved: 'Appeal resolved',
  restored: 'Restored',
};

export function humanize(value: string | null | undefined): string {
  if (!value) return '';
  const text = value.replace(/[_.]+/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface ModerationTab {
  key: string;
  label: string;
  capability: CommCapability;
  /** Case states listed under this tab; null lists every state. */
  states: readonly string[] | null;
}

export const MODERATION_TABS: readonly ModerationTab[] = [
  { key: 'all', label: 'All cases', capability: 'communication.moderation.view', states: null },
  { key: 'triage', label: 'Triage', capability: 'communication.moderation.triage', states: ['reported'] },
  { key: 'decide', label: 'Decisions', capability: 'communication.moderation.decide', states: ['triaged'] },
  {
    key: 'restrict',
    label: 'Restrictions',
    capability: 'communication.moderation.restrict',
    states: ['decided_violation'],
  },
  {
    key: 'appeals',
    label: 'Appeals',
    capability: 'communication.moderation.appeal.resolve',
    states: ['appealed'],
  },
  {
    key: 'restore',
    label: 'Restorations',
    capability: 'communication.moderation.restore',
    states: ['appeal_resolved'],
  },
];
