import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  describeAuthorityFindings,
  findAuthorityFields,
} from './authority-fields.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

export const AUTHORITY_FIELD_POLICY_KEY = 'f79:authority-field-policy';

export interface AuthorityFieldPolicyOptions {
  /** Dotted body paths reviewed as NOT authority for this handler. */
  reviewedExemptions: readonly string[];
}

/**
 * Opt a handler into the full FR-002 authority-field rule. Handlers without
 * this decorator still get the prototype-pollution half (always on); the
 * route inventory (FR-005) tracks which handlers have been reviewed.
 */
export const AuthorityFieldPolicy = (options: AuthorityFieldPolicyOptions) =>
  SetMetadata(AUTHORITY_FIELD_POLICY_KEY, options);

/**
 * Feature 79 FR-002 guard. Runs before the handler and before any domain
 * logic, so a rejected body has no partial effect (BP-GLOBAL-AC-002).
 */
@Injectable()
export class AuthorityFieldGuard implements CanActivate {
  private readonly logger = new Logger(AuthorityFieldGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const body: unknown = context
      .switchToHttp()
      .getRequest<{ body?: unknown }>().body;
    if (body === undefined || body === null || typeof body !== 'object')
      return true;
    const policy = this.reflector.getAllAndOverride<
      AuthorityFieldPolicyOptions | undefined
    >(AUTHORITY_FIELD_POLICY_KEY, [context.getHandler(), context.getClass()]);
    const findings = findAuthorityFields(
      body,
      policy?.reviewedExemptions ?? [],
    ).filter(
      (f) => policy !== undefined || f.fieldClass === 'prototype_pollution',
    );
    if (findings.length === 0) return true;
    // Class only: no value, no identifier (INV-SEC-005).
    this.logger.warn(
      JSON.stringify({
        event: SECURITY_CONTENT_SIGNALS.inputRejected,
        classes: [...new Set(findings.map((f) => f.fieldClass))],
      }),
    );
    throw new DomainException(
      ErrorCode.SECURITY_FIELD_NOT_ALLOWED,
      'The request contains a field that is not allowed',
      { fields: describeAuthorityFindings(findings) },
    );
  }
}
