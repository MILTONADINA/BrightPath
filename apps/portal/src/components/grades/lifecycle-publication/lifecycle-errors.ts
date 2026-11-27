/**
 * Staff-facing wording for academic-publication refusals (FR-009..FR-012).
 * The server is authoritative; this only names the refusal so the operator
 * knows what happened and what to do next. No grade value or learner name is
 * ever echoed from the error body.
 */
import {
  toAcademicPublicationError,
  type AcademicPublicationError,
} from '@/lib/api/academic-publication/grade-publication';

export type LifecycleErrorKind =
  | 'stale'
  | 'conflict'
  | 'deadline'
  | 'evidence'
  | 'reviewer-conflict'
  | 'stage-disabled'
  | 'not-granted'
  | 'not-approved'
  | 'self-forbidden'
  | 'duplicate'
  | 'validation'
  | 'not-found'
  | 'indeterminate'
  | 'other';

export interface LifecycleErrorView {
  kind: LifecycleErrorKind;
  status: number | null;
  code: string | null;
  title: string;
  message: string;
  /** Retry must reuse the same intent (the first attempt may have committed). */
  retrySameIntent: boolean;
  /** Non-identifying server facts, e.g. { deadline_at } or { required, supplied }. */
  details: Record<string, unknown> | null;
}

const CODE_TEXT: Record<string, { kind: LifecycleErrorKind; title: string; message: string }> = {
  'GRADE.VERSION.STALE_BASE': {
    kind: 'stale',
    title: 'This grade changed since you opened it',
    message:
      'Another change is pending or was made first. Both versions are kept; reload the history and act on the current version.',
  },
  'GRADE.VERSION.CONCURRENT_CHANGE': {
    kind: 'conflict',
    title: 'Concurrent change',
    message: 'Someone else changed this grade at the same time. Reload the history and try again.',
  },
  'GRADE.VERSION.INVALID_TRANSITION': {
    kind: 'conflict',
    title: 'Not allowed in the current state',
    message: 'This action does not apply to the grade in its current state (one current state only).',
  },
  'GRADE.PUBLICATION.NOT_APPROVED': {
    kind: 'not-approved',
    title: 'Only an approved version can be published',
    message: 'Draft, submitted, rejected, withdrawn or stale versions are never published.',
  },
  'GRADE.APPROVAL.SELF_FORBIDDEN': {
    kind: 'self-forbidden',
    title: 'Preparer cannot publish',
    message: 'The person who prepared this grade cannot publish it.',
  },
  'GRADE.APPEAL.DEADLINE_PASSED': {
    kind: 'deadline',
    title: 'Appeal window closed',
    message: "The school's appeal window for this grade has passed.",
  },
  'GRADE.APPEAL.EVIDENCE_INSUFFICIENT': {
    kind: 'evidence',
    title: 'Not enough evidence',
    message: "The appeal does not meet the evidence minimum in the school's policy.",
  },
  'GRADE.REVIEW.CONFLICT': {
    kind: 'reviewer-conflict',
    title: 'Impartial reviewer required',
    message:
      'You filed, prepared, earlier reviewed or declared a conflict on this grade. Another reviewer must decide it.',
  },
  'GRADE.REVIEW.DUPLICATE': {
    kind: 'duplicate',
    title: 'Already decided',
    message: 'This appeal has already been decided.',
  },
  'GRADE.STAGE.DISABLED': {
    kind: 'stage-disabled',
    title: 'Stage not in school policy',
    message: "The school's signed assessment policy has no appeal stage.",
  },
  'ACADEMIC.CAPABILITY.NOT_GRANTED': {
    kind: 'not-granted',
    title: 'Not permitted',
    message: 'Your role has not been granted this operation.',
  },
  'ACADEMIC.POLICY.NOT_SIGNED': {
    kind: 'stage-disabled',
    title: 'No signed assessment policy',
    message: "The school's assessment policy has not been signed, so grade operations are unavailable.",
  },
  'GRADE.VALUE.OUT_OF_RANGE': {
    kind: 'validation',
    title: 'Value out of range',
    message: "The value is outside the assessment's scale.",
  },
  'GRADE.VERSION.NOT_FOUND': {
    kind: 'not-found',
    title: 'Grade version not found',
    message: 'The version is not in your school.',
  },
  'GRADE.APPEAL.NOT_FOUND': {
    kind: 'not-found',
    title: 'Appeal not found',
    message: 'The appeal is not in your school.',
  },
};

/** Map any thrown value to a staff-facing refusal view. */
export function describeLifecycleError(error: unknown): LifecycleErrorView {
  const parsed: AcademicPublicationError = toAcademicPublicationError(error);
  if (parsed.indeterminate) {
    return {
      kind: 'indeterminate',
      status: parsed.status,
      code: parsed.code,
      title: 'Outcome unknown',
      message:
        'The request may or may not have been recorded. Retry: the same request id is reused, so it cannot be applied twice.',
      retrySameIntent: true,
      details: null,
    };
  }
  const known = parsed.code ? CODE_TEXT[parsed.code] : undefined;
  if (known) {
    return {
      ...known,
      status: parsed.status,
      code: parsed.code,
      retrySameIntent: false,
      details: parsed.details,
    };
  }
  if (parsed.status === 400 || parsed.status === 422) {
    return {
      kind: 'validation',
      status: parsed.status,
      code: parsed.code,
      title: 'Check the form',
      message: 'The server rejected one or more fields.',
      retrySameIntent: false,
      details: null,
    };
  }
  if (parsed.status === 403) {
    return {
      kind: 'not-granted',
      status: parsed.status,
      code: parsed.code,
      title: 'Not permitted',
      message: 'You are not permitted to perform this action.',
      retrySameIntent: false,
      details: null,
    };
  }
  return {
    kind: 'other',
    status: parsed.status,
    code: parsed.code,
    title: 'Request refused',
    message: 'The request was refused. Reload and try again.',
    retrySameIntent: false,
    details: null,
  };
}
