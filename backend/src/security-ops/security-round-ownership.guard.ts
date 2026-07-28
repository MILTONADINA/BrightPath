import { ForbiddenException } from '@nestjs/common';
import { CreateSecurityRoundDto } from './dto/security-ops.dto';

/**
 * Per-record ownership + safe-field rules for a patrol round UPDATE.
 *
 * Rationale (R78): POST /security-ops/rounds is an idempotent upsert keyed on a
 * client-supplied UUID. The tenant scope on the existence lookup stops a
 * CROSS-tenant overwrite, but inside a tenant every SECURITY officer could see
 * every round id (GET /security-ops/rounds returns them) and re-POST it — the
 * update then re-stamped officer_id to the caller and reset status/notes,
 * erasing an incident record and its accountability trail. The offline sync
 * runner (sync-security-round.runner.ts) already enforced the ownership rule;
 * the online path did not. These helpers make the online path enforce the SAME
 * rule.
 */

/**
 * Roles that may update ANY round in the tenant. Kept byte-identical to
 * PRIVILEGED_ROUND_ROLES in sync-security-round.runner.ts so the online and
 * offline paths cannot drift into two different authorization rules.
 */
export const PRIVILEGED_ROUND_ROLES = ['admin', 'principal'];

/**
 * Throws unless the caller may overwrite this round.
 *
 * A plain SECURITY officer is confined to rounds they own. officer_id is
 * nullable (`officer_id String? @db.Uuid`), so an unattributed legacy row is
 * NOT owned by anybody — a non-privileged caller is denied (fail closed).
 */
export function assertRoundOwnership(
  existing: { officer_id: string | null },
  userId: string,
  roles?: string[],
): void {
  const privileged = (roles ?? []).some((r) =>
    PRIVILEGED_ROUND_ROLES.includes(r),
  );
  if (!privileged && existing.officer_id !== userId) {
    throw new ForbiddenException('You can only update your own rounds');
  }
}

/**
 * Fields an idempotent replay is allowed to write onto an EXISTING round.
 *
 * Only what the caller actually supplied: a body that omits `status`/`notes`
 * must NOT silently blank an `issue` round back to `clear` with empty notes —
 * that is the mechanism that destroyed the incident evidence. `officer_id` is
 * deliberately never written on update, so a replay (or a privileged
 * correction) can never re-attribute a patrol to a different officer.
 */
export function buildRoundUpdateData(data: CreateSecurityRoundDto): {
  checkpoint: string;
  status?: string;
  notes?: string;
} {
  return {
    checkpoint: data.checkpoint,
    ...(data.status !== undefined ? { status: data.status } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
  };
}
