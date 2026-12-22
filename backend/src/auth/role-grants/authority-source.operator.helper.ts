/**
 * Feature 30 FR-043 / FR-053 / FR-056: may this person act as a rostered
 * operator. Only a write path records the roster order; a read admits only the
 * roster that is exactly the recorded mark.
 */
import {
  operatorEntryRefusal,
  verifyOperatorRoster,
} from './authority-operator-roster.helper';
import type {
  OperatorRosterMarkStore,
  OperatorRosterSource,
} from './authority-source.ports';
import { isLiveOperator } from './authority-source.profile.helper';
import type { AuthorityRefusal } from './authority-source.rules.helper';
import type { RoleGrantClient } from './role-grant.resolver';

export async function operatorRefusal(
  ports: { roster: OperatorRosterSource; marks: OperatorRosterMarkStore },
  q: {
    personId: string;
    capability: string;
    now: Date;
    tx: RoleGrantClient;
    /** True only on a write path; anything else never records. */
    records: boolean;
  },
): Promise<AuthorityRefusal | null> {
  const verified = verifyOperatorRoster(
    await ports.roster.current(q.tx),
    q.now,
  );
  if (!verified) return 'OPERATOR_ROSTER_UNVERIFIED';
  const { sequence, digest } = verified;
  const mark = q.records
    ? await ports.marks.raise({ sequence, digest }, q.tx)
    : await ports.marks.read(q.tx);
  if (!mark || mark.sequence < sequence) return 'ROSTER_SEQUENCE_UNKNOWN';
  if (mark.sequence !== sequence || mark.digest !== digest)
    return 'ROSTER_SUPERSEDED';
  const refusal = operatorEntryRefusal(
    verified,
    q.personId,
    q.capability,
    q.now,
  );
  if (refusal) return refusal;
  return (await isLiveOperator(q.tx, q.personId)) ? null : 'PROFILE_NOT_LIVE';
}
