/**
 * Authorize the prerequisite, then create the membership with the record id the
 * server returned. Each call keeps its intent id until a definitive answer, so a
 * lost response replays instead of acting twice. The prerequisite intent is keyed
 * on learner and kind only: a refused create (for example a full class) reuses the
 * same authorized record. Nothing is queued offline.
 */
import { useRef, useState } from 'react';
import {
  authorizePrerequisite,
  createMembership,
  failureOf,
  isReleaseRefusal,
  newEnrolIntentId,
  type Membership,
} from './enrol-api';
import { ENROL_COPY, refusalText } from './enrol.strings';

export interface EnrolDetails {
  learnerId: string;
  cohortId: string;
  kind: string;
  effectiveFrom: string;
}

export type EnrolState =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'enrolled'; membership: Membership }
  | { kind: 'problem'; severity: 'error' | 'warning' | 'info'; message: string };

/** A prerequisite record that can no longer be used, so the next try records a new one. */
const DROP_PREREQUISITE = ['ENROLMENT_PREREQUISITE_NOT_AUTHORIZED', 'ENROLMENT_INTENT_REUSED'];

function intentFor(store: Map<string, string>, key: string): string {
  const existing = store.get(key);
  if (existing) return existing;
  const created = newEnrolIntentId();
  store.set(key, created);
  return created;
}

export function useEnrolLearner(organizationId: string | null) {
  const [state, setState] = useState<EnrolState>({ kind: 'idle' });
  const prerequisiteIntents = useRef(new Map<string, string>());
  const membershipIntents = useRef(new Map<string, string>());

  const enrol = async (details: EnrolDetails) => {
    if (!organizationId) return;
    const prerequisiteKey = JSON.stringify([organizationId, details.learnerId, details.kind]);
    let membershipKey: string | null = null;
    setState({ kind: 'busy' });
    try {
      const record = await authorizePrerequisite({
        organization_id: organizationId,
        learner_id: details.learnerId,
        prerequisite_kind: details.kind,
        intent_id: intentFor(prerequisiteIntents.current, prerequisiteKey),
      });
      membershipKey = JSON.stringify([organizationId, details.learnerId, details.cohortId, details.effectiveFrom, record.id]);
      const membership = await createMembership({
        organization_id: organizationId,
        learner_id: details.learnerId,
        cohort_version_id: details.cohortId,
        effective_from: details.effectiveFrom,
        prerequisite_record_id: record.id,
        intent_id: intentFor(membershipIntents.current, membershipKey),
      });
      prerequisiteIntents.current.delete(prerequisiteKey);
      membershipIntents.current.delete(membershipKey);
      setState({ kind: 'enrolled', membership });
    } catch (error) {
      if (isReleaseRefusal(error)) {
        setState({ kind: 'problem', severity: 'info', message: ENROL_COPY.notInRelease });
        return;
      }
      const { code, status } = failureOf(error);
      if (status === null || status === 408 || status >= 500) {
        setState({ kind: 'problem', severity: 'warning', message: ENROL_COPY.unconfirmed });
        return;
      }
      if (membershipKey) membershipIntents.current.delete(membershipKey);
      if (!membershipKey || (code && DROP_PREREQUISITE.includes(code))) {
        prerequisiteIntents.current.delete(prerequisiteKey);
      }
      setState({ kind: 'problem', severity: 'error', message: refusalText(code) });
    }
  };

  return { state, enrol, reset: () => setState({ kind: 'idle' }) };
}
