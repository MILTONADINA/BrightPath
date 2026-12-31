/**
 * TEST support: a signed operator roster that is current in real time, and the
 * authority the commercial-policy routes ask over it.
 */
import { rosterFixture } from '../auth/role-grants/authority-source.spec-helper';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import type {
  OperatorRosterMarkStore,
  OperatorRosterSource,
  RosterMark,
} from '../auth/role-grants/authority-source.ports';

const HOUR = 3_600_000;

export type RosterEntries = Readonly<Record<string, readonly string[]>>;

export function liveRoster() {
  let recordedMark: RosterMark | null = null;
  const record = (verified: RosterMark) => {
    if (!recordedMark || verified.sequence > recordedMark.sequence)
      recordedMark = { ...verified };
    return Promise.resolve(recordedMark);
  };
  const mark: OperatorRosterMarkStore = {
    read: () => Promise.resolve(recordedMark),
    raise: record,
  };
  let sequence = 0;
  let current = rosterFixture({ rawEntries: [] });
  const source: OperatorRosterSource = {
    current: () => Promise.resolve(current.current()),
  };
  return {
    source,
    mark,
    /**
     * Installs a new roster naming `entries`. `recorded` leaves the order mark
     * as an earlier write of the deployment would have (FR-056).
     */
    async install(entries: RosterEntries, recorded = true): Promise<void> {
      const now = Date.now();
      current = rosterFixture({
        sequence: ++sequence,
        issuedAt: new Date(now - 60_000),
        expiresAt: new Date(now + HOUR),
        rawEntries: Object.entries(entries).map(([person, capabilities]) => ({
          person_id: person,
          capabilities,
          effective_from: new Date(now - 60_000).toISOString(),
          expires_at: new Date(now + HOUR).toISOString(),
          revoked: false,
        })),
      });
      if (!recorded) return;
      const verified = verifyOperatorRoster(current.current(), new Date());
      if (!verified) throw new Error('test roster does not verify');
      await record(verified);
    },
  };
}
