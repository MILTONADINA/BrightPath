/**
 * BPB-API-REPLAY capability vocabulary (reconciliation is a NARROW capability).
 *
 * Both are school duties (feature 56): named school capabilities of the closed
 * catalogue, given by the school's administrator. PROVISIONAL, the owner
 * confirms before main. A role label, rank or wildcard admits nobody.
 */
export const API_REPLAY_CAPABILITIES = {
  statusRead: 'api.replay.status.read',
  reconcile: 'api.replay.effect.reconcile',
} as const;

export type ApiReplayCapability =
  (typeof API_REPLAY_CAPABILITIES)[keyof typeof API_REPLAY_CAPABILITIES];
