/** Feature 30 FR-043 / FR-053: may this person act as a rostered operator. */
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
  q: { personId: string; capability: string; now: Date; tx: RoleGrantClient },
): Promise<AuthorityRefusal | null> {
  const verified = verifyOperatorRoster(
    await ports.roster.current(q.tx),
    q.now,
  );
  if (!verified) return 'OPERATOR_ROSTER_UNVERIFIED';
  const { sequence, digest } = verified;
  const mark = await ports.marks.raise({ sequence, digest }, q.tx);
  if (!mark) return 'ROSTER_SEQUENCE_UNKNOWN';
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
