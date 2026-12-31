/**
 * Feature 30 FR-060: what the tenant owner may read of the lifecycle record.
 * The service answers the record an operator reads; an owner-facing route
 * passes it through here. Another actor's id and reason never reach the owner.
 */
import type { LifecycleTimelinePage } from './lifecycle-timeline.service';

export function ownerTimelinePage(
  page: LifecycleTimelinePage,
  readerId: string,
): LifecycleTimelinePage & { pagination: 'LIVE_KEYSET' } {
  return {
    ...page,
    pagination: 'LIVE_KEYSET',
    items: page.items.map((entry) =>
      entry.actor_id === readerId
        ? entry
        : { ...entry, actor_id: null, reason: null },
    ),
  };
}
