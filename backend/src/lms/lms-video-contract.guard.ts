/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) FR-005 / US-72.5: opaque-identity
 * contract for course-material, lesson and timetable rows.
 *
 * Wraps the pure validator `findProviderSecretViolations` so that a row (on
 * the way in, as a request body, or on the way out, as a serialized
 * response) carrying a meeting secret, a password, a join URL or a raw
 * recording/storage URL is rejected with a validation error. Only opaque
 * provider identities may appear; authorized users obtain exact short-lived
 * capabilities from NestJS instead of a stored secret.
 *
 * The error names the offending JSON paths and reasons only; it never echoes
 * the offending value (it may be a secret).
 */
import {
  CallHandler,
  ExecutionContext,
  Logger,
  NestInterceptor,
  PipeTransform,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  findProviderSecretViolations,
  isOpaqueProviderIdentity,
  type ContractViolation,
} from '../common/graph-lms-video-provider-policy-helper';

/** Reference keys whose values MUST be opaque identities (never locators). */
export const LMS_VIDEO_OPAQUE_REF_KEYS: readonly string[] = [
  'video_lesson_ref',
  'lesson_ref',
  'provider_session_ref',
  'provider_account_ref',
  'recording_ref',
  'storage_object_ref',
];

export type LmsVideoContractViolation =
  ContractViolation | { readonly path: string; readonly reason: 'not_opaque' };

const MAX_REPORTED_PATHS = 20;

function opaqueRefViolations(
  record: unknown,
  path: string,
  depth: number,
): LmsVideoContractViolation[] {
  if (depth > 16 || record === null || typeof record !== 'object') return [];
  if (record instanceof Date) return [];
  if (Array.isArray(record)) {
    return record.flatMap((item, index) =>
      opaqueRefViolations(item, `${path}[${index}]`, depth + 1),
    );
  }
  const out: LmsVideoContractViolation[] = [];
  for (const [key, value] of Object.entries(
    record as Record<string, unknown>,
  )) {
    const childPath = `${path}.${key}`;
    if (
      LMS_VIDEO_OPAQUE_REF_KEYS.includes(key.toLowerCase()) &&
      value !== null &&
      value !== undefined &&
      !isOpaqueProviderIdentity(value)
    ) {
      out.push({ path: childPath, reason: 'not_opaque' });
      continue;
    }
    out.push(...opaqueRefViolations(value, childPath, depth + 1));
  }
  return out;
}

/** Every contract violation in a course, lesson or timetable record. */
export function findLmsVideoContractViolations(
  record: unknown,
): LmsVideoContractViolation[] {
  const seen = new Set<string>();
  const all: LmsVideoContractViolation[] = [
    ...findProviderSecretViolations(record),
    ...opaqueRefViolations(record, '$', 0),
  ];
  return all.filter((violation) => {
    const key = `${violation.path}|${violation.reason}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Throw the registered validation error when the record breaks the contract.
 * `subject` is a fixed label (e.g. 'course_material'), never user content.
 */
export function assertLmsVideoContract(record: unknown, subject: string): void {
  const violations = findLmsVideoContractViolations(record);
  if (violations.length === 0) return;
  throw new DomainException(
    ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED,
    'Course and timetable records may hold opaque lesson references only, never meeting secrets, join links or raw recording or storage URLs.',
    {
      subject,
      violations: violations
        .slice(0, MAX_REPORTED_PATHS)
        .map((violation) => ({
          path: violation.path,
          reason: violation.reason,
        })),
      truncated: violations.length > MAX_REPORTED_PATHS,
    },
  );
}

/**
 * Request-body pipe: rejects an incoming row before any write. Instantiate
 * with a fixed subject label: `new LmsVideoContractPipe('course_material')`.
 */
export class LmsVideoContractPipe implements PipeTransform<unknown, unknown> {
  constructor(private readonly subject = 'lms_record') {}

  transform(value: unknown): unknown {
    assertLmsVideoContract(value, this.subject);
    return value;
  }
}

/**
 * Response interceptor: a serializer that would emit a secret fails closed
 * with the validation error instead of leaking it. Instantiate per route:
 * `@UseInterceptors(new LmsVideoContractInterceptor('course_material'))`.
 */
export class LmsVideoContractInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LmsVideoContractInterceptor.name);

  constructor(private readonly subject = 'lms_record') {}

  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(
      map((body: unknown) => {
        try {
          assertLmsVideoContract(body, this.subject);
        } catch (error) {
          // Paths only; never the value.
          this.logger.error(
            `lms-video contract violation in ${this.subject} serializer`,
          );
          throw error;
        }
        return body;
      }),
    );
  }
}
