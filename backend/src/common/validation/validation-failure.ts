import { ValidationError } from 'class-validator';
import { ErrorCode } from '../errors/error-codes';
import { DomainException } from '../errors/domain.exception';
import { isAuthorityFieldName } from './authority-field-denylist';
import { CROSS_FIELD_CONSTRAINTS } from './cross-field.decorators';

/**
 * Feature 53 FR-007: converts class-validator errors into ONE typed failure
 * that carries namespaced codes and safe field paths. Rejected values, class
 * instances and class-validator message text are never copied: the message is
 * constant and only constraint NAMES and sanitised path segments are exposed.
 */
export interface ValidationFieldIssue {
  path: string;
  code: ErrorCode;
  constraint: string;
  /** Safe, value-free guidance; omitted when it could quote the input. */
  message?: string;
}

export const VALIDATION_FAILURE_MESSAGE = 'Validation failed';
const MAX_ISSUES = 50;
/** Hard stop while walking a hostile payload (each element may fail). */
const MAX_WALKED_ISSUES = 2000;
const SAFE_SEGMENT = /^[A-Za-z0-9_]{1,64}$/;
const REDACTED_SEGMENT = '[invalid]';
const MAX_MESSAGE_LENGTH = 200;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The validator's own wording is shown only when it provably does not quote
 * the rejected value (feature 53 FR-007). Unknown-field messages are never
 * shown: they would repeat a caller-chosen key name.
 */
export function safeConstraintMessage(
  constraint: string,
  message: string | undefined,
  value: unknown,
): string | undefined {
  if (!message || constraint === 'whitelistValidation') return undefined;
  if (message.length > MAX_MESSAGE_LENGTH) return undefined;
  if (value !== null && typeof value === 'object') {
    // Containers cannot be compared cheaply; their messages describe bounds.
    return message.includes(JSON.stringify(value)) ? undefined : message;
  }
  if (value === undefined || value === null) return message;
  if (
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    typeof value !== 'boolean' &&
    typeof value !== 'bigint'
  ) {
    return message;
  }
  const text = String(value);
  if (text === '') return message;
  const quoted =
    text.length >= 4
      ? message.includes(text)
      : new RegExp(
          `(^|[^A-Za-z0-9])${escapeRegExp(text)}([^A-Za-z0-9]|$)`,
        ).test(message);
  return quoted ? undefined : message;
}

/** Most specific first: the top-level code of a mixed failure. */
const CODE_PRIORITY: readonly ErrorCode[] = [
  ErrorCode.VALIDATION_FIELD_AUTHORITY_REJECTED,
  ErrorCode.VALIDATION_COLLECTION_TOO_LARGE,
  ErrorCode.VALIDATION_COMBINATION_INVALID,
  ErrorCode.VALIDATION_FIELD_UNKNOWN,
  ErrorCode.VALIDATION_FIELD_REQUIRED,
  ErrorCode.VALIDATION_FIELD_INVALID,
];

function safeSegment(segment: string): string {
  return SAFE_SEGMENT.test(segment) ? segment : REDACTED_SEGMENT;
}

export function classifyConstraint(
  constraint: string,
  property: string,
  value?: unknown,
): ErrorCode {
  if (constraint === 'whitelistValidation') {
    return isAuthorityFieldName(property)
      ? ErrorCode.VALIDATION_FIELD_AUTHORITY_REJECTED
      : ErrorCode.VALIDATION_FIELD_UNKNOWN;
  }
  // A MISSING collection also fails arrayMaxSize; only a real array that is
  // over its bound is TOO_LARGE. The value is read here and never copied out.
  if (constraint === 'arrayMaxSize' && Array.isArray(value)) {
    return ErrorCode.VALIDATION_COLLECTION_TOO_LARGE;
  }
  if (CROSS_FIELD_CONSTRAINTS.has(constraint)) {
    return ErrorCode.VALIDATION_COMBINATION_INVALID;
  }
  if (constraint === 'isDefined') return ErrorCode.VALIDATION_FIELD_REQUIRED;
  return ErrorCode.VALIDATION_FIELD_INVALID;
}

export function flattenValidationErrors(
  errors: readonly ValidationError[],
  parent = '',
  out: ValidationFieldIssue[] = [],
): ValidationFieldIssue[] {
  for (const error of errors) {
    if (out.length >= MAX_WALKED_ISSUES) break;
    const segment = safeSegment(String(error.property ?? ''));
    const path = parent ? `${parent}.${segment}` : segment;
    for (const constraint of Object.keys(error.constraints ?? {})) {
      if (out.length >= MAX_WALKED_ISSUES) break;
      const message = safeConstraintMessage(
        constraint,
        error.constraints?.[constraint],
        error.value,
      );
      out.push({
        path: path || '(body)',
        code: classifyConstraint(
          constraint,
          String(error.property ?? ''),
          error.value,
        ),
        constraint,
        ...(message && { message }),
      });
    }
    if (error.children?.length) {
      flattenValidationErrors(error.children, path, out);
    }
  }
  return out;
}

export function primaryValidationCode(
  issues: readonly ValidationFieldIssue[],
): ErrorCode {
  for (const code of CODE_PRIORITY) {
    if (issues.some((issue) => issue.code === code)) return code;
  }
  return ErrorCode.VALIDATION_FAILED;
}

/**
 * Bound the reported list without losing a class: the first issue of every
 * distinct code is always kept, then the rest fill up to MAX_ISSUES in order.
 */
export function boundIssues(
  issues: readonly ValidationFieldIssue[],
): ValidationFieldIssue[] {
  if (issues.length <= MAX_ISSUES) return [...issues];
  const keep = new Set<ValidationFieldIssue>();
  const seen = new Set<ErrorCode>();
  for (const issue of issues) {
    if (!seen.has(issue.code)) {
      seen.add(issue.code);
      keep.add(issue);
    }
  }
  for (const issue of issues) {
    if (keep.size >= MAX_ISSUES) break;
    keep.add(issue);
  }
  return issues.filter((issue) => keep.has(issue));
}

export function buildValidationFailure(
  errors: readonly ValidationError[],
): DomainException {
  const allIssues = flattenValidationErrors(errors);
  const issues = boundIssues(allIssues);
  // The primary code reads the full walk so a bounded list cannot hide it.
  return new DomainException(
    primaryValidationCode(allIssues),
    VALIDATION_FAILURE_MESSAGE,
    { fields: issues },
  );
}
