import type { PrismaService } from '../prisma/prisma.service';

/**
 * Read-only release-control history for the platform view (feature 08 US-08.5,
 * FR-005, FR-009; Screen Requirements "manifests, cohorts, key registry":
 * read-only state, transition history and receipts, "verification failed"
 * with reason code). Bounded reads; no manifest bytes, signatures, key ids,
 * request digests or actor ids are returned.
 */

/** Transitions returned per manifest page (bounded read). */
export const TRANSITIONS_PER_PAGE_LIMIT = 500;
/** Most recent verification refusals returned with a page. */
export const VERIFICATION_FAILURES_LIMIT = 20;

const REFUSAL_ACTIONS = [
  'release.manifest.refused',
  'release.manifest.transition_refused',
];

export interface ManifestHistoryEntry {
  from_state: string | null;
  to_state: string;
  receipt_digest: string;
  created_at: Date;
}

export async function manifestTransitions(
  prisma: PrismaService,
  manifestIds: readonly string[],
): Promise<Map<string, ManifestHistoryEntry[]>> {
  const history = new Map<string, ManifestHistoryEntry[]>();
  if (manifestIds.length === 0) return history;
  const rows = await prisma.manifest_transitions.findMany({
    where: { manifest_id: { in: [...manifestIds] } },
    select: {
      manifest_id: true,
      from_state: true,
      to_state: true,
      receipt_digest: true,
      created_at: true,
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: TRANSITIONS_PER_PAGE_LIMIT,
  });
  for (const { manifest_id, ...entry } of rows) {
    const list = history.get(manifest_id) ?? [];
    list.push(entry);
    history.set(manifest_id, list);
  }
  return history;
}

/** Latest admission/transition refusals, by reason code only. */
export function recentVerificationFailures(prisma: PrismaService) {
  return prisma.control_plane_audit_facts.findMany({
    where: {
      action: { in: REFUSAL_ACTIONS },
      resource_type: 'release_manifest',
    },
    select: { action: true, outcome_code: true, created_at: true },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: VERIFICATION_FAILURES_LIMIT,
  });
}
