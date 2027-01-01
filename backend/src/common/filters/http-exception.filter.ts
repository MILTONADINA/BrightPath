import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  Optional,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { DomainException } from '../errors/domain.exception';
import { SentryService } from '../monitoring/sentry.service';
import {
  guardianHeld,
  isGuardianFence,
} from '../../guardians/guardian-review-required';
import { mapPrismaError } from './prisma-error.mapper';
import {
  poolSaturationException,
  poolSaturationOutcome,
} from './pool-saturation.helper';
import {
  poolRetryAfterSeconds,
  resolvePoolConfig,
} from '../../prisma/pool-config.helper';
import { correlationIdFor } from '../errors/error-contract.redaction';
import {
  errorContractFields,
  redactedErrorPayload,
} from './error-envelope.helper';
import {
  envelopeHints,
  isPreAuthCeremonyPath,
  neutralizePreAuthCeremonyError,
  toUxFieldErrors,
  UxFieldError,
  withoutSubmittedValues,
} from '../ux/ux-error-recovery.helper';
import { fallbackCodeForStatus } from './side-state-code.helper';
import { logRefusal } from './refusal-log.helper';
import { isExplicitDevelopmentOrTest } from '../runtime-environment';
import { requestMachineClass } from '../machine-route.helper';
import { answerMachineRefusal } from '../machine-refusal.helper';
import {
  resolveApiReplayException,
  withholdResendInstruction,
} from '../api-replay/api-replay-exception.helper';
import {
  redactExceptionForReport,
  scrubLogText,
  scrubLogTextOrNull,
} from '../log-redaction.util';

const MALFORMED_JSON_MESSAGE =
  /is not valid JSON|JSON at position|Unexpected (token|end of JSON)/;

/**
 * Global exception filter — formats all errors in standard API response format.
 * Handles both generic HttpExceptions and domain-specific DomainExceptions (Batch 1.3).
 *
 * DomainException responses include a structured error code (e.g., ATTENDANCE.RECORD.ALREADY_EXISTS)
 * that web and Flutter clients can switch on for domain-specific UX handling.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(@Optional() private readonly sentryService?: SentryService) {}

  catch(thrown: unknown, host: ArgumentsHost) {
    // Feature 21 P3-34: the hold fence answers a sentence, never a raw error.
    const raw = isGuardianFence(thrown) ? guardianHeld() : thrown;
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    if (
      requestMachineClass(request) &&
      raw instanceof HttpException &&
      raw.getStatus() < 500 &&
      raw.getStatus() !== 409 &&
      raw.getStatus() !== 429
    ) {
      // Status class only; no credentials, payload, path or private identifiers.
      const correlationId = answerMachineRefusal(response);
      this.logger.warn(
        `machine_request_refused correlation_id=${correlationId}`,
      );
      return;
    }
    // BPB-API-REPLAY FR-010: a declared replay route never answers a possible
    // effect with a generic gateway failure or a resend instruction.
    // SCALE-5 (INV-SCALE-004): a saturated pool sheds with 503 + Retry-After
    // when no effect can have committed; otherwise the effect is INDETERMINATE.
    const saturation = poolSaturationOutcome(raw, request);
    const exception = saturation
      ? poolSaturationException(saturation)
      : resolveApiReplayException(raw, request);
    if (
      saturation === 'shed' &&
      typeof response.setHeader === 'function' &&
      !response.headersSent
    ) {
      response.setHeader(
        'Retry-After',
        String(poolRetryAfterSeconds(resolvePoolConfig())),
      );
    }
    withholdResendInstruction(exception, response);
    // Never copy query parameters into logs, monitoring, or the client-facing
    // error envelope; signed URLs and recovery links may contain secrets.
    const requestPath = request.path || request.url.split('?')[0];
    // FR-008: logs and error reports never carry raw email, IP, user agent,
    // credential, card, learner or phone data, even when it sits in a path.
    const loggedPath = scrubLogText(requestPath);
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';
    let code: string = 'INTERNAL_SERVER_ERROR';
    let details: Record<string, unknown> | null = null;
    let validationErrors: Record<string, string[]> | null = null;
    // Feature 40 FR-009: structured `{path, code}` field errors; never values.
    let fieldErrors: UxFieldError[] = [];

    const prismaMapped = mapPrismaError(exception);

    if (exception instanceof DomainException) {
      // Domain-specific error — use the structured error code
      status = exception.getStatus();
      code = exception.code;
      message = (exception.getResponse() as Record<string, unknown>)
        .message as string;
      details = exception.details || null;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as Record<string, unknown>;
        message = (responseObj.message as string) || message;
        // A JSON parse failure from the body parser quotes a fragment of the
        // rejected body; never echo it (feature 53 FR-007).
        if (
          status === HttpStatus.BAD_REQUEST &&
          MALFORMED_JSON_MESSAGE.test(message)
        ) {
          message = 'Request body is not valid JSON';
        }

        // Handle validation errors (from class-validator via ValidationPipe)
        if (Array.isArray(responseObj.message)) {
          message = 'Validation failed';
          validationErrors = { validation: responseObj.message as string[] };
          code = 'VALIDATION.FAILED';
        } else if (responseObj.errors && Array.isArray(responseObj.errors)) {
          // Handle structured validation errors from our custom exceptionFactory
          message = (responseObj.message as string) || 'Validation failed';
          // Feature 40 FR-009: never echo submitted values (a raw
          // ValidationError carries `value` and `target`).
          validationErrors = {
            fields: withoutSubmittedValues(responseObj.errors) as string[],
          };
          fieldErrors = toUxFieldErrors(responseObj.errors);
          code = 'VALIDATION.FAILED';
          // Feature 25 FR-008: safe field paths only, never rejected values.
          details = {
            fields: (responseObj.errors as Array<{ field?: unknown }>)
              .map((e) => e?.field)
              .filter((f): f is string => typeof f === 'string'),
          };
        } else if (
          typeof responseObj.code === 'string' &&
          responseObj.code.trim() !== ''
        ) {
          // Guards and other policy layers attach stable machine-readable
          // codes (for example MFA_REQUIRED). Preserve that contract instead
          // of collapsing every structured 403 into the generic FORBIDDEN.
          code = responseObj.code;
        }
        // FR-005 (feature 02, INV-CONC-019): a proven no-effect refusal may carry a
        // retained-intent body (authored intent + current authorized version). Only
        // exceptions that declare provenNoEffect pass details through.
        if (
          (exception as { provenNoEffect?: unknown }).provenNoEffect === true &&
          typeof responseObj.details === 'object' &&
          responseObj.details !== null &&
          !Array.isArray(responseObj.details)
        ) {
          details = responseObj.details as Record<string, unknown>;
        }
      }

      // Fallback code when none was set (feature 41 FR-006: a bare 401 is
      // AUTH.SESSION.REQUIRED; see side-state-code.helper.ts).
      // 'INTERNAL_SERVER_ERROR' is the sentinel initial value of `code`,
      // not an ErrorCode member, so the comparison is intentional.
      if (code === 'INTERNAL_SERVER_ERROR') {
        code = fallbackCodeForStatus(status);
      }
    } else if (this.isMulterError(exception)) {
      // Multer aborted the upload before the handler ran (fileSize/count/field
      // limit — the DoS backstop set via MULTER_UPLOAD_LIMITS). This is a client
      // fault, so return a clean 413/400 rather than letting it fall through to
      // the generic 500 path below. The type guard narrows `exception` here.
      const mErr = exception;
      if (mErr.code === 'LIMIT_FILE_SIZE') {
        status = HttpStatus.PAYLOAD_TOO_LARGE;
        code = 'PAYLOAD_TOO_LARGE';
        message = 'Uploaded file exceeds the maximum allowed size';
      } else {
        status = HttpStatus.BAD_REQUEST;
        code = 'BAD_REQUEST';
        message = 'Invalid file upload';
      }
      this.logger.warn(
        `Multer rejected an upload (${scrubLogText(mErr.code ?? 'unknown')}) on ${request.method} ${loggedPath}`,
      );
    } else if (prismaMapped) {
      // Systemic safety net: an UNHANDLED Prisma input/constraint error (P2002
      // unique, P2023 malformed uuid, P2000 value-too-long, …) would otherwise
      // fall through to the generic 500 below. Map the client-fault codes to
      // the correct 4xx so a bad request never masquerades as a server error.
      // mapPrismaError returns null for genuine server faults (pool/timeout),
      // which then take the 500 path and alert. The raw Prisma message (which
      // leaks the failing query + tenant_id) is never sent — a clean one is.
      status = prismaMapped.status;
      code = prismaMapped.code;
      message = prismaMapped.message;
      this.logger.warn(
        `Prisma error mapped to ${status} on ${request.method} ${loggedPath}: ${scrubLogText(
          (exception as { code?: string }).code ?? 'validation',
        )}`,
      );
    } else if (exception instanceof Error) {
      // F-021: never surface a raw non-HttpException message to the client.
      // These carry internal detail (e.g. Prisma logs the failing query incl.
      // the tenant_id and the full query shape). Log the original server-side
      // for diagnosis, but return a generic message in EVERY environment — the
      // previous prod-only redaction below leaked internals on dev/preview.
      this.logger.error(
        `Unexpected error: ${scrubLogText(exception.message)}`,
        scrubLogTextOrNull(exception.stack) ?? undefined,
        `${request.method} ${loggedPath}`,
      );
      message = 'An unexpected error occurred. Please try again later.';
      details = null;
    }

    // AE-U2: guard-stage refusals never reach an interceptor; log them here.
    logRefusal(this.logger, request, status, code);

    // Forward 5xx (unexpected) errors to Sentry for alerting.
    // `status` is narrowed to an HttpStatus enum value by the assignments
    // above; the numeric threshold is intentional and ESLint would
    // otherwise flag it as an unsafe enum/number comparison.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison
    if (status >= 500 && this.sentryService) {
      // Carry the per-request correlation id into Sentry so a 500 can be tied
      // back to the structured HTTP log line (LoggingInterceptor sets both
      // request.requestId and the X-Request-Id header).
      const requestId =
        (request as Request & { requestId?: string }).requestId ??
        (request.headers?.['x-request-id'] as string | undefined);
      this.sentryService.captureException(redactExceptionForReport(exception), {
        url: loggedPath,
        method: request.method,
        statusCode: status,
        ...(requestId && { requestId }),
      });
    }

    // Don't expose internal error details in production
    if (
      !isExplicitDevelopmentOrTest() &&
      status === HttpStatus.INTERNAL_SERVER_ERROR
    ) {
      message = 'An unexpected error occurred. Please try again later.';
      details = null;
    }

    // Feature 40 FR-009/FR-010: typed user_key + safe next action. Validation
    // failures always point at the fields; the entered input stays client-side.
    let hints: { user_key: string; next_action: string } | null =
      code === 'VALIDATION.FAILED'
        ? {
            user_key: 'errors.validation.failed',
            next_action: 'CORRECT_FIELDS',
          }
        : envelopeHints(code);

    // Feature 40 FR-009: on a pre-auth credential ceremony, an unknown
    // account, a wrong credential and every other existence-revealing answer
    // leave as ONE envelope (status, code, message, key, action), so the
    // response cannot be used to learn whether an account exists.
    const neutral =
      code === 'VALIDATION.FAILED' || !isPreAuthCeremonyPath(requestPath)
        ? null
        : neutralizePreAuthCeremonyError(code, status);
    if (neutral) {
      status = neutral.status;
      code = neutral.code;
      message = neutral.message;
      details = null;
      validationErrors = null;
      fieldErrors = [];
      hints = { user_key: neutral.user_key, next_action: neutral.next_action };
    }
    // Feature 25 (BP-ERROR-CONTRACT-001): registry binding, correlation id and
    // redaction are added beside the existing shape (rollout step 1).
    const correlationId = correlationIdFor(
      (request as Request & { requestId?: string }).requestId,
      request.headers?.['x-request-id'],
    );
    if (typeof response.setHeader === 'function' && !response.headersSent) {
      response.setHeader('X-Request-Id', correlationId);
    }
    const contract = errorContractFields(code, status, correlationId);
    const redacted = redactedErrorPayload(code, message, details);
    message = redacted.message;
    details = redacted.details;

    // justified: canonical error-envelope builder — this is the ONE place
    // success:false is correct, paired with the real HTTP status set below.
    const errorResponse = {
      success: false,
      data: null,
      error: {
        code,
        message,
        message_key: contract.message_key,
        correlation_id: contract.correlation_id,
        envelope_version: contract.envelope_version,
        retryable: contract.retryable,
        retryability: contract.retryability,
        reconciliation: contract.reconciliation,
        client_transition: contract.client_transition,
        // Feature 53 FR-007: the same correlation id under its request_id name.
        request_id: contract.correlation_id,
        ...(details && { details }),
        ...(validationErrors && { errors: validationErrors }),
        ...(hints && hints),
        ...(fieldErrors.length > 0 && { fields: fieldErrors }),
      },
      meta: {
        timestamp: new Date().toISOString(),
        path: requestPath,
        method: request.method,
      },
    };

    // Feature 79 FR-013: an error carries the same no-store and nosniff as a
    // successful sensitive response, even when a handler set a cacheable
    // header before it failed.
    if (!response.headersSent && typeof response.setHeader === 'function') {
      response.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
      response.setHeader('X-Content-Type-Options', 'nosniff');
    }
    response.status(status).json(errorResponse);
  }

  /**
   * True for a Multer upload-limit error (thrown by FileInterceptor before the
   * route handler runs). Duck-typed on `name === 'MulterError'` so the filter
   * needs no dependency on multer's types.
   */
  private isMulterError(
    exception: unknown,
  ): exception is Error & { code?: string } {
    return exception instanceof Error && exception.name === 'MulterError';
  }
}
