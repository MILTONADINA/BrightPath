import {
  ArgumentMetadata,
  Logger,
  ValidationPipe,
  ValidationPipeOptions,
} from '@nestjs/common';
import { ErrorCode } from '../errors/error-codes';
import { DomainException } from '../errors/domain.exception';
import {
  VALIDATION_FAILURE_MESSAGE,
  buildValidationFailure,
} from './validation-failure';

/**
 * Feature 53 FR-002: the ONE global pipe configuration. Unknown top-level and
 * nested fields are rejected (never stripped) before any service call, and the
 * failure is the typed VALIDATION.* envelope with no echoed values.
 */
const logger = new Logger('Validation');

/** Keys that would pollute a prototype if a later merge copied them. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);
const BODY_PATH = '(body)';
/** JSON-bomb bound: no operation in the profile nests deeper than this. */
export const MAX_PAYLOAD_DEPTH = 12;

export const BRIGHTPATH_VALIDATION_PIPE_OPTIONS: ValidationPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  // The target instance is never attached. The value stays on each error only
  // so the factory can tell an over-limit array from a missing one; the
  // factory never copies it into the failure.
  validationError: { target: false, value: true },
  exceptionFactory: (errors) => {
    const failure = buildValidationFailure(errors);
    // One redacted line: stable code and path count only; never values.
    logger.warn(
      `validation_rejected code=${failure.code} fields=${errors.length}`,
    );
    return failure;
  },
};

function structuralIssue(
  value: unknown,
  depth = 0,
  path = '',
): { path: string; constraint: string } | undefined {
  if (value === null || typeof value !== 'object') return undefined;
  if (depth > MAX_PAYLOAD_DEPTH) return { path, constraint: 'maxDepth' };
  const entries = Array.isArray(value)
    ? value.map((item, index): [string, unknown] => [String(index), item])
    : Object.keys(value).map((key): [string, unknown] => [
        key,
        (value as Record<string, unknown>)[key],
      ]);
  for (const [key, child] of entries) {
    const childPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEYS.has(key)) {
      return { path: childPath, constraint: 'forbiddenKey' };
    }
    const nested = structuralIssue(child, depth + 1, childPath);
    if (nested) return nested;
  }
  return undefined;
}

export class BrightPathValidationPipe extends ValidationPipe {
  /** Exposed so the shared-bootstrap spec can assert the exact options. */
  readonly brightPathOptions: ValidationPipeOptions;

  constructor() {
    super(BRIGHTPATH_VALIDATION_PIPE_OPTIONS);
    this.brightPathOptions = BRIGHTPATH_VALIDATION_PIPE_OPTIONS;
  }

  override async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<unknown> {
    if (metadata.type === 'body' || metadata.type === 'query') {
      this.rejectStructuralHazards(value, metadata);
    }
    return super.transform(value, metadata);
  }

  /** Prototype-pollution keys, depth bombs and non-object bodies for a DTO. */
  private rejectStructuralHazards(
    value: unknown,
    metadata: ArgumentMetadata,
  ): void {
    const dtoBody =
      metadata.type === 'body' &&
      typeof metadata.metatype === 'function' &&
      metadata.metatype !== Object &&
      metadata.metatype !== Array;
    if (dtoBody && Array.isArray(value)) {
      this.reject(BODY_PATH, 'notAnObject', ErrorCode.VALIDATION_FIELD_INVALID);
    }
    const issue = structuralIssue(value);
    if (issue) {
      this.reject(
        issue.path,
        issue.constraint,
        ErrorCode.VALIDATION_FIELD_UNKNOWN,
      );
    }
  }

  private reject(path: string, constraint: string, code: ErrorCode): never {
    const safePath = (path === BODY_PATH ? [path] : path.split('.'))
      .map((segment) =>
        segment === BODY_PATH || /^[A-Za-z0-9_]{1,64}$/.test(segment)
          ? segment
          : '[invalid]',
      )
      .join('.');
    logger.warn(`validation_rejected code=${code} fields=1`);
    throw new DomainException(code, VALIDATION_FAILURE_MESSAGE, {
      fields: [{ path: safePath, code, constraint }],
    });
  }
}
