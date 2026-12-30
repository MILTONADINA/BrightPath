/**
 * BPB-SECURITY-PRINCIPAL-THREAT D3 - FR-010 / US-82.5 provider callback contract.
 *
 * Spec: features/feature-82-security-principal-threat.md (FR-010, US-82.5,
 * API table "Provider auth hook"). A public or provider callback MUST still
 * require operation publication, strict input validation, provider
 * authentication and correlation, idempotency and abuse controls, and a
 * callback without raw authentication fails with its own contract and never
 * falls back to public access.
 *
 * This file turns the pure verdict `callbackContractSatisfied` (D2 helper) into
 * a per-request guard for POST /internal/auth-hooks/login-attempt. Every
 * rejection is its own typed DomainException; bodies carry only the rejection
 * class and (for invalid input) the offending property names, never a user id,
 * IP, correlation id or secret.
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  callbackContractSatisfied,
  type CallbackRejection,
  type CallbackVerdict,
  type ProviderCallbackContract,
} from '../common/graph-security-principal-threat-policy-helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { AuthHookSecretGuard } from './auth-hook-secret.guard';
import { LoginAttemptHookDto } from './dto/auth-hook.dto';

/** Closed operation id of the login-attempt provider callback. */
export const AUTH_HOOK_LOGIN_ATTEMPT_OPERATION = 'auth.hook.login_attempt';

/** Standard Webhooks headers the identity provider sends with each hook. */
export const PROVIDER_CORRELATION_HEADER = 'webhook-id';
export const PROVIDER_TIMESTAMP_HEADER = 'webhook-timestamp';

/** Replay window for the provider timestamp (both directions). */
export const AUTH_HOOK_MAX_CLOCK_SKEW_MS = 5 * 60_000;

/** Bounded, opaque correlation id: no whitespace, no control characters. */
export const PROVIDER_CORRELATION_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;

/**
 * The login-attempt hook is an identity-provider (control-plane) callback: the
 * attempt is made against an auth account before any tenant is resolved, so
 * its correlation scope is this closed catalogue class, never a body-supplied
 * tenant. The security service derives the account's tenant server-side.
 */
export const IDENTITY_PROVIDER_CORRELATION_SCOPE =
  'control-plane:identity-provider';

/** Namespace for the derived Idempotency-Key fed to IdempotencyInterceptor. */
export const AUTH_HOOK_IDEMPOTENCY_PREFIX = 'auth-hook:';

/**
 * Operation publication. No signed release manifest exists yet (ADR-007 is
 * proposed), so publication mirrors ReleaseAdmissionGuard exactly: a
 * release-restricted runtime publishes NOTHING (deny by default), and only an
 * explicit development/test runtime publishes this one operation.
 */
export function publishedAuthHookOperations(
  env: Readonly<Record<string, string | undefined>> = process.env,
): readonly string[] {
  return isReleaseRestrictedRuntime(env)
    ? []
    : [AUTH_HOOK_LOGIN_ATTEMPT_OPERATION];
}

export function authHookCallbackContract(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ProviderCallbackContract {
  return {
    provider: 'identity-provider',
    operationId: AUTH_HOOK_LOGIN_ATTEMPT_OPERATION,
    publishedOperations: publishedAuthHookOperations(env),
    maxClockSkewMs: AUTH_HOOK_MAX_CLOCK_SKEW_MS,
  };
}

function singleHeader(
  req: Pick<Request, 'headers'>,
  name: string,
): string | null {
  const raw = req.headers?.[name];
  const value = Array.isArray(raw) ? (raw.length === 1 ? raw[0] : null) : raw;
  return typeof value === 'string' ? value : null;
}

/** The provider correlation id, or null when absent or out of bounds. */
export function providerCorrelationId(
  req: Pick<Request, 'headers'>,
): string | null {
  const value = singleHeader(req, PROVIDER_CORRELATION_HEADER);
  return value !== null && PROVIDER_CORRELATION_ID_PATTERN.test(value)
    ? value
    : null;
}

/** Provider send time from a Standard Webhooks unix-seconds timestamp. */
export function providerSentAt(req: Pick<Request, 'headers'>): Date | null {
  const value = singleHeader(req, PROVIDER_TIMESTAMP_HEADER);
  if (value === null || !/^\d{1,12}$/.test(value)) return null;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? new Date(seconds * 1000) : null;
}

/** Strict body validation (whitelist + forbidNonWhitelisted), property names only. */
export function invalidLoginAttemptProperties(body: unknown): string[] {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return ['body'];
  const instance = plainToInstance(LoginAttemptHookDto, body);
  const errors = validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });
  return errors.map((e) => e.property).sort();
}

/** Provider authentication through the single source of truth (the secret guard). */
export function providerAuthenticated(context: ExecutionContext): boolean {
  try {
    return new AuthHookSecretGuard().canActivate(context) === true;
  } catch {
    return false;
  }
}

export interface AuthHookCallbackEvaluation {
  verdict: CallbackVerdict;
  invalidProperties: string[];
  correlationId: string | null;
}

/** FR-010: evaluate every clause of the callback contract for one request. */
export function evaluateAuthHookCallback(
  context: ExecutionContext,
  env: Readonly<Record<string, string | undefined>> = process.env,
  now: Date = new Date(),
): AuthHookCallbackEvaluation {
  const req = context.switchToHttp().getRequest<Request>();
  const invalidProperties = invalidLoginAttemptProperties(req.body);
  const correlationId = providerCorrelationId(req);
  const verdict = callbackContractSatisfied(
    {
      operationId: AUTH_HOOK_LOGIN_ATTEMPT_OPERATION,
      rawAuthenticationVerified: providerAuthenticated(context),
      inputValid: invalidProperties.length === 0,
      correlationKey: correlationId,
      correlatedTenantId: IDENTITY_PROVIDER_CORRELATION_SCOPE,
      // Standard Webhooks: the message id IS the provider's idempotency key.
      idempotencyKey: correlationId,
      sentAt: providerSentAt(req),
    },
    authHookCallbackContract(env),
    now,
  );
  return { verdict, invalidProperties, correlationId };
}

const REJECTION_CODES: Record<CallbackRejection, ErrorCode> = {
  CALLBACK_NOT_PUBLISHED: ErrorCode.AUTH_CALLBACK_NOT_PUBLISHED,
  CALLBACK_UNAUTHENTICATED: ErrorCode.AUTH_CALLBACK_UNAUTHENTICATED,
  CALLBACK_INPUT_INVALID: ErrorCode.AUTH_CALLBACK_INPUT_INVALID,
  CALLBACK_CORRELATION_MISSING: ErrorCode.AUTH_CALLBACK_CORRELATION_MISSING,
  CALLBACK_IDEMPOTENCY_MISSING: ErrorCode.AUTH_CALLBACK_IDEMPOTENCY_MISSING,
  CALLBACK_STALE: ErrorCode.AUTH_CALLBACK_STALE,
};

const REJECTION_MESSAGES: Record<CallbackRejection, string> = {
  CALLBACK_NOT_PUBLISHED: 'This callback operation is not enabled',
  CALLBACK_UNAUTHENTICATED: 'Callback authentication failed',
  CALLBACK_INPUT_INVALID: 'Callback payload is invalid',
  CALLBACK_CORRELATION_MISSING: 'Callback correlation is missing or invalid',
  CALLBACK_IDEMPOTENCY_MISSING: 'Callback idempotency key is missing',
  CALLBACK_STALE: 'Callback timestamp is outside the accepted window',
};

/** One typed DomainException per rejection; never a public fallback. */
export function callbackRejectionException(
  rejection: CallbackRejection,
  invalidProperties: readonly string[] = [],
): DomainException {
  const details: Record<string, unknown> = {
    rejection,
    publicFallback: false,
  };
  if (rejection === 'CALLBACK_INPUT_INVALID') {
    details.fields = [...invalidProperties];
  }
  return new DomainException(
    REJECTION_CODES[rejection],
    REJECTION_MESSAGES[rejection],
    details,
  );
}

/**
 * Bind the provider correlation id as the request's Idempotency-Key so the
 * shared IdempotencyInterceptor (which runs after guards) replays a duplicate
 * delivery's stored outcome instead of recording a second failed attempt (a
 * duplicate failure would otherwise advance the lockout counter), and answers
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST when the same id carries a
 * different body. Any caller-supplied key is overwritten: only the
 * provider-authenticated correlation id may name this effect.
 */
export function bindProviderIdempotencyKey(
  req: Pick<Request, 'headers'>,
  correlationId: string,
): void {
  delete req.headers['x-idempotency-key'];
  req.headers['idempotency-key'] =
    `${AUTH_HOOK_IDEMPOTENCY_PREFIX}${correlationId}`;
}

@Injectable()
export class AuthHookCallbackContractGuard implements CanActivate {
  private readonly logger = new Logger(AuthHookCallbackContractGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const { verdict, invalidProperties, correlationId } =
      evaluateAuthHookCallback(context);
    if (!verdict.satisfied || correlationId === null) {
      const rejection = verdict.rejection ?? 'CALLBACK_CORRELATION_MISSING';
      // Bounded, identifier-free operational signal.
      this.logger.warn(
        JSON.stringify({ event: 'auth_hook.callback_rejected', rejection }),
      );
      throw callbackRejectionException(rejection, invalidProperties);
    }
    bindProviderIdempotencyKey(
      context.switchToHttp().getRequest<Request>(),
      correlationId,
    );
    return true;
  }
}
