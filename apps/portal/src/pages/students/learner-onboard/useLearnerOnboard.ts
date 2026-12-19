/**
 * BP-LEARNER-ONBOARD-001 flow: validate (no effect), then commit under one
 * intent id. A lost answer, a 408 or any 5xx leaves the outcome unknown (the
 * server may have saved it), so it keeps the intent and the retry replays; a
 * definitive answer or changed details rotate it. A commit is offered only for the exact
 * details the last validation passed. Nothing is queued offline.
 */
import { useRef, useState } from 'react';
import {
  learnerOnboardErrorCode,
  newLearnerOnboardIntentId,
  onboardLearner,
  type LearnerOnboardInput,
  type LearnerOnboardResult,
} from '@/lib/api/learner-onboard';
import { learnerOnboardRefusal, type LearnerOnboardRefusal } from './learner-onboard.strings';

export type LearnerOnboardDetails = Omit<LearnerOnboardInput, 'mode' | 'intent_id'>;

export type LearnerOnboardState =
  | { kind: 'idle' }
  | { kind: 'busy'; mode: 'validate' | 'commit' }
  | { kind: 'validated'; result: LearnerOnboardResult; key: string }
  | { kind: 'committed'; result: LearnerOnboardResult }
  | { kind: 'refused'; refusal: LearnerOnboardRefusal }
  | { kind: 'indeterminate'; mode: 'validate' | 'commit' };

export function detailsKey(details: LearnerOnboardDetails): string {
  return JSON.stringify([
    details.learner_number.trim(),
    details.first_name.trim(),
    (details.middle_name ?? '').trim(),
    details.last_name.trim(),
    details.cohort_version_id,
    details.effective_from,
  ]);
}

function clean(details: LearnerOnboardDetails): LearnerOnboardDetails {
  const middle = (details.middle_name ?? '').trim();
  return {
    ...details,
    learner_number: details.learner_number.trim(),
    first_name: details.first_name.trim(),
    last_name: details.last_name.trim(),
    ...(middle ? { middle_name: middle } : { middle_name: undefined }),
  };
}

/** No answer, a timeout or a server fault: the save may or may not have happened. */
function outcomeUnknown(status: number | null): boolean {
  return status === null || status === 408 || status >= 500;
}

export function useLearnerOnboard(organizationId: string | null) {
  const [state, setState] = useState<LearnerOnboardState>({ kind: 'idle' });
  const intent = useRef<{ key: string; id: string } | null>(null);

  const intentFor = (key: string) => {
    if (!intent.current || intent.current.key !== key) intent.current = { key, id: newLearnerOnboardIntentId() };
    return intent.current.id;
  };

  const run = async (mode: 'validate' | 'commit', details: LearnerOnboardDetails) => {
    if (!organizationId) return;
    const key = detailsKey(details);
    const body: LearnerOnboardInput = { mode, ...clean(details) };
    if (mode === 'commit') body.intent_id = intentFor(key);
    setState({ kind: 'busy', mode });
    try {
      const result = await onboardLearner(organizationId, body);
      if (mode === 'commit') intent.current = null;
      setState(mode === 'validate' ? { kind: 'validated', result, key } : { kind: 'committed', result });
    } catch (error) {
      const { code, status } = learnerOnboardErrorCode(error);
      if (outcomeUnknown(status)) {
        setState({ kind: 'indeterminate', mode });
        return;
      }
      if (mode === 'commit') intent.current = null;
      setState({ kind: 'refused', refusal: learnerOnboardRefusal(code, status) });
    }
  };

  return {
    state,
    validate: (details: LearnerOnboardDetails) => run('validate', details),
    commit: (details: LearnerOnboardDetails) => run('commit', details),
    reset: () => setState({ kind: 'idle' }),
  };
}
