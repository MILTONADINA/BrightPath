import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BffRequestIntakeGuard } from './bff-request-intake.guard';
import { BffWebSessionRuntime } from './bff-web-session.runtime';

/**
 * INV-SEC-027: application-wide portal cookie intake (ADR-005).
 *
 * AppModule registers this global guard immediately after release admission
 * and before the throttler and the subscription, forced-password and MFA
 * guards, so every one of them evaluates the validated cookie principal rather
 * than falling through to "no Bearer, not my concern". The reviewed
 * BffRequestIntakeGuard does the work; this wrapper only binds it to the
 * server-owned runtime.
 *
 * With the runtime disabled (BFF_WEB_SESSION_ENABLED not exactly `true`) the
 * guard is inert: a presented portal cookie is ignored exactly as before
 * activation, native Bearer intake is unchanged, and operators can disable
 * portal cookie authentication without affecting Flutter (AUTH-WEB-AC-009).
 */
@Injectable()
export class BffGlobalIntakeGuard implements CanActivate {
  private readonly intake: BffRequestIntakeGuard | null;

  constructor(runtime: BffWebSessionRuntime, reflector: Reflector) {
    const components = runtime.components;
    this.intake =
      components === null
        ? null
        : new BffRequestIntakeGuard(
            components.policy,
            components.authenticator,
            reflector,
          );
  }

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    return this.intake === null ? true : this.intake.canActivate(context);
  }
}
