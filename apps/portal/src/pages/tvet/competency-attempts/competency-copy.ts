/**
 * Feature 91 user-facing copy. Every refusal message maps from the registered
 * error code (UX Content: plain language, what happened and what to do next,
 * no internal ids or stack text). The kind tells the screen which state to show.
 */
import { useEffect, useState } from 'react';
import { competencyErrorCode, competencyHttpStatus } from './competency-contract';

export type CompetencyRefusalKind = 'denied' | 'conflict' | 'refused' | 'offline' | 'error';

export interface CompetencyRefusal {
  kind: CompetencyRefusalKind;
  code: string | null;
  message: string;
}

export const COMPETENCY_OFFLINE_COPY =
  'You are offline. Assessments and award decisions need a connection. Nothing was saved.';

export const NOT_CONFIRMED_COPY =
  'Not confirmed. Retry: the same request is sent again and cannot create a second record.';

const BY_CODE: Record<string, { kind: CompetencyRefusalKind; message: string }> = {
  'COMPETENCY.ASSESSOR_NOT_INDEPENDENT': {
    kind: 'refused',
    message: 'You trained this learner; another assessor is required for this component.',
  },
  'COMPETENCY.ASSESSOR_NOT_QUALIFIED': {
    kind: 'refused',
    message:
      'You hold no current assessor qualification for this unit and rule. A qualified assessor must record this component.',
  },
  'COMPETENCY.COMPONENT_NOT_IN_RULE': {
    kind: 'refused',
    message: 'This component is not part of the rule for this unit. Nothing was saved.',
  },
  'COMPETENCY.ACCOMMODATION_UNAPPROVED': {
    kind: 'refused',
    message:
      'This evidence form needs an approved accommodation for this learner, unit and rule. Missing: the approval record.',
  },
  'COMPETENCY.ATTEMPTS_EXHAUSTED': {
    kind: 'refused',
    message: 'All permitted attempts have been used. The learner can appeal or ask for support.',
  },
  'COMPETENCY.POLICY_PRECONDITION_FAILED': {
    kind: 'refused',
    message: 'A condition of the reassessment policy is not met. No attempt was opened.',
  },
  'COMPETENCY.OUTCOME_IMMUTABLE': {
    kind: 'conflict',
    message: 'This outcome is already recorded and cannot be changed. Reload to see it.',
  },
  'COMPETENCY.RULE_INVALID': {
    kind: 'refused',
    message: 'The rule version for this unit is incomplete. Ask the curriculum office to correct it.',
  },
  'COMPETENCY.RULE_VERSION_STALE': {
    kind: 'conflict',
    message: 'The rule in force has changed. Reload and try again.',
  },
  'COMPETENCY.DECISION_STALE_BASE': {
    kind: 'conflict',
    message: 'Another decision was recorded since you opened this. Reload and try again.',
  },
  'COMPETENCY.AWARD_NO_RULE': {
    kind: 'refused',
    message: 'No award rule is in force for this programme, so no decision can be recorded.',
  },
  'COMPETENCY.AWARD_DECISION_FORBIDDEN': {
    kind: 'refused',
    message:
      'This decision is not permitted: check that the learner is eligible, a reason is given, and you did not assess this learner.',
  },
  'COMPETENCY.CAPABILITY_NOT_GRANTED': {
    kind: 'denied',
    message: 'You do not have permission to do this.',
  },
  'RELEASE.OPERATION.DISABLED': {
    kind: 'denied',
    message: 'This is not available in your release.',
  },
};

export function describeCompetencyRefusal(error: unknown): CompetencyRefusal {
  const code = competencyErrorCode(error);
  const known = code ? BY_CODE[code] : undefined;
  if (known) return { code, ...known };
  const status = competencyHttpStatus(error);
  if (status === 401 || status === 403) {
    return { code, kind: 'denied', message: 'You do not have permission to do this.' };
  }
  if (status === 409) {
    return { code, kind: 'conflict', message: 'This changed since you opened it. Reload and try again.' };
  }
  if (status === undefined) return { code, kind: 'error', message: NOT_CONFIRMED_COPY };
  return { code, kind: 'error', message: 'This was not saved. Nothing changed. Try again.' };
}

/** Readable earliest permitted date for a minimum-interval refusal. */
export function formatCompetencyEarliest(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(d);
}

/**
 * US-91.5: plain-language text for each unmet reassessment condition the
 * server named in COMPETENCY.POLICY_PRECONDITION_FAILED details.missing.
 */
export function describeCompetencyConditions(details: Record<string, unknown>): string[] {
  const missing = details.missing;
  if (missing === 'min_interval') {
    const iso = typeof details.earliestPermittedAt === 'string' ? details.earliestPermittedAt : '';
    const when = formatCompetencyEarliest(iso);
    return [
      when
        ? `Too soon since the last attempt. The next attempt can be opened from ${when}.`
        : 'Too soon since the last attempt. The minimum interval set by the rule has not passed.',
    ];
  }
  if (missing === 'cost_settlement') {
    return ['The reassessment fee is not settled. The attempt can be opened once the fee is recorded as settled.'];
  }
  if (missing === 'reassessment_policy') {
    return ['No reassessment policy is in force, so only a first attempt can be opened.'];
  }
  const keys = Array.isArray(missing) ? missing.filter((m): m is string => typeof m === 'string') : [];
  return keys.length > 0 ? [`Safety preconditions not recorded: ${keys.join(', ')}.`] : [];
}

export function describeCompetencyInterval(days: number | null | undefined): string {
  if (days === null || days === undefined) return 'None stated by the rule';
  return days === 1 ? 'At least 1 day after the last attempt' : `At least ${days} days after the last attempt`;
}

export const DECISION_LABELS: Record<string, string> = {
  award: 'Award',
  refuse: 'Refuse',
  withdraw: 'Withdraw',
  correct: 'Correct',
};

/** Tracks navigator.onLine; every write in this feature is online-only. */
export function useCompetencyOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Short, readable form of an opaque id for display next to a label. */
export function shortRef(id: string | null | undefined): string {
  return id ? id.slice(0, 8) : '';
}
