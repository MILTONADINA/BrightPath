import type {
  entitlement_suspension_events,
  tenant_cancellation_events,
  tenant_restriction_events,
  tenant_subscription_terms,
  tenant_trials,
} from '@prisma/client';
import type { LifecycleTimelineEntry } from './lifecycle-timeline.service';

/** Merge the five tenant-predicated source pages into one (created_at DESC, id DESC) list. */
export function mergeTimelineFacts(
  restrictions: tenant_restriction_events[],
  suspensions: entitlement_suspension_events[],
  cancellations: tenant_cancellation_events[],
  terms: tenant_subscription_terms[],
  trials: tenant_trials[],
): LifecycleTimelineEntry[] {
  const merged: LifecycleTimelineEntry[] = [
    ...restrictions.map((e) => ({
      id: e.id,
      source: 'restriction' as const,
      subject_id: e.restriction_id,
      transition: e.transition,
      occurred_at: e.created_at,
      effective_at: e.effective_at,
      actor_id: e.actor_id,
      reason: e.reason,
    })),
    ...suspensions.map((e) => ({
      id: e.id,
      source: 'suspension' as const,
      subject_id: e.suspension_id,
      transition: e.transition,
      occurred_at: e.created_at,
      effective_at: e.effective_at,
      actor_id: e.actor_id,
      reason: e.reason,
    })),
    ...cancellations.map((e) => ({
      id: e.id,
      source: 'cancellation' as const,
      subject_id: e.cancellation_id,
      transition: e.fact,
      occurred_at: e.created_at,
      effective_at: null,
      actor_id: e.actor_id,
      reason: null,
    })),
    ...terms.map((e) => ({
      id: e.id,
      source: 'subscription_terms' as const,
      subject_id: e.offer_id,
      transition: e.state,
      occurred_at: e.created_at,
      effective_at: e.activated_at,
      actor_id: e.activated_by,
      reason: e.held_reason ?? null,
    })),
    ...trials.map((e) => ({
      id: e.id,
      source: 'trial' as const,
      subject_id: e.offer_id,
      transition: e.state,
      occurred_at: e.created_at,
      effective_at: e.starts_at,
      actor_id: e.started_by,
      reason: null,
    })),
  ].sort((a, b) => {
    const dt = b.occurred_at.getTime() - a.occurred_at.getTime();
    if (dt !== 0) return dt;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
  return merged;
}
