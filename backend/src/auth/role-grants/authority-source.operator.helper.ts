/**
 * Feature 30 FR-091 / FR-053 / FR-056 / FR-067: may this person act as a
 * rostered operator. Only a write path records the roster order, only for a
 * caller the roster names, and only a bounded step ahead; a read admits only
 * the roster that is exactly the recorded mark.
 */
import {
  operatorEntryRefusal,
  verifyOperatorRoster,
} from './authority-operator-roster.helper';
import type {
  OperatorRosterMarkStore,
  OperatorRosterSource,
  RosterMark,
} from './authority-source.ports';
import { isLiveOperator } from './authority-source.profile.helper';
import type { AuthorityRefusal } from './authority-source.rules.helper';
import type { RoleGrantClient } from './role-grant.resolver';

/**
 * FR-067: the furthest a recorded order may move at once. The mark is append
 * only, so without a bound one roster at the largest integer would refuse every
 * later one.
 */
export const ROSTER_SEQUENCE_MAX_STEP = 1000;

/**
 * The mark as it stands after this question. The mark only rises, so a step
 * that is in bounds when read is still in bounds when raised.
 */
async function orderMark(
  marks: OperatorRosterMarkStore,
  verified: RosterMark,
  records: boolean,
  tx: RoleGrantClient,
): Promise<RosterMark | null | 'OUT_OF_RANGE'> {
  if (!records) return marks.read(tx);
  const recorded = (await marks.read(tx))?.sequence ?? 0;
  if (verified.sequence - recorded > ROSTER_SEQUENCE_MAX_STEP) {
    return 'OUT_OF_RANGE';
  }
  const { sequence, digest } = verified;
  return marks.raise({ sequence, digest }, tx);
}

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
  // A named entry of any state, so a revocation is still recorded.
  if (!verified.entries.some((e) => e.person_id === q.personId)) {
    return 'NOT_ON_ROSTER';
  }
  const { sequence, digest } = verified;
  const mark = await orderMark(ports.marks, verified, q.records, q.tx);
  if (mark === 'OUT_OF_RANGE') return 'ROSTER_SEQUENCE_OUT_OF_RANGE';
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

/**
 * Feature 30 FR-101: is this person a rostered platform operator at all. Some
 * capability the roster names them for must be current and unrevoked, under the
 * same verified, recorded roster as any other question.
 */
export async function rosteredOperator(
  ports: { roster: OperatorRosterSource; marks: OperatorRosterMarkStore },
  q: {
    personId: string;
    now: Date;
    tx: RoleGrantClient;
    records: boolean;
  },
): Promise<boolean> {
  const verified = verifyOperatorRoster(
    await ports.roster.current(q.tx),
    q.now,
  );
  const named = verified?.entries.find((e) => e.person_id === q.personId);
  for (const capability of named?.capabilities ?? []) {
    if (typeof capability !== 'string') continue;
    if (!(await operatorRefusal(ports, { ...q, capability }))) return true;
  }
  return false;
}
