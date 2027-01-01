/** English strings of the LMS governed records page. */
export type Family = 'discussion-holds' | 'discussion-retention' | 'offline-quiz-proofs';

export const FAMILIES: Record<
  Family,
  { tab: string; start: string; stop: string; startLabel: string; stopLabel: string; publisher: string }
> = {
  'discussion-holds': {
    tab: 'Discussion holds',
    start: 'place',
    stop: 'release',
    startLabel: 'Hold on a post',
    stopLabel: 'Release the hold',
    publisher: 'discussion holds',
  },
  'discussion-retention': {
    tab: 'Retention plans',
    start: 'approve',
    stop: 'withdraw',
    startLabel: 'Retention plan',
    stopLabel: 'Withdraw the plan',
    publisher: 'discussion retention',
  },
  'offline-quiz-proofs': {
    tab: 'Offline quiz proofs',
    start: 'record',
    stop: 'withdraw',
    startLabel: 'Proof receipt',
    stopLabel: 'Withdraw the proof',
    publisher: 'offline quiz proofs',
  },
};

export const PROOF_KINDS: Record<string, string> = {
  leakage_integrity_threat_model: 'Leakage and integrity threat model',
  authoritative_timing: 'Authoritative timing',
  bounded_attempt_package: 'Bounded attempt package',
  anti_replay: 'Anti-replay',
  crash_recovery: 'Crash recovery',
  clock_tamper: 'Clock tampering',
  reconciliation: 'Reconciliation',
};

export const COPY = {
  title: 'Discussion and quiz records',
  noSchool: 'No school is selected for this account.',
  empty: 'No records yet. Draft the first one below.',
  noPosts: 'No discussion posts yet. Posts appear here once a class writes in a forum.',
  loading: 'Loading',
  offline: 'You are offline. Nothing can be saved until the connection is back.',
  failed: 'The request was not completed.',
  named: (who: string) =>
    `Publishing needs a different person whom the school named for ${who}. Drafting needs the matching permission.`,
};
