/**
 * BPB-API-REPLAY capability vocabulary (reconciliation is a NARROW capability).
 *
 * Grants are deny-by-default: OWNER-GRANT-001 is undecided, so no role holds
 * either capability and every reconciliation read or action is refused. A role
 * label, rank or wildcard never creates authority (CLAUDE.md rule 10).
 */
import type { AppRole } from '../../auth/app-roles';

export const API_REPLAY_CAPABILITIES = {
  statusRead: 'api_replay.status.read',
  reconcile: 'api_replay.effect.reconcile',
} as const;

export type ApiReplayCapability =
  (typeof API_REPLAY_CAPABILITIES)[keyof typeof API_REPLAY_CAPABILITIES];

/** OWNER-GRANT-001 undecided: every grant list is empty. */
export const API_REPLAY_CAPABILITY_GRANTS: Readonly<
  Record<ApiReplayCapability, readonly AppRole[]>
> = {
  'api_replay.status.read': [],
  'api_replay.effect.reconcile': [],
};

export function holdsApiReplayCapability(
  roles: readonly string[] | undefined,
  capability: ApiReplayCapability,
): boolean {
  const granted = API_REPLAY_CAPABILITY_GRANTS[capability] as readonly string[];
  return (roles ?? []).some((r) => granted.includes(r));
}
