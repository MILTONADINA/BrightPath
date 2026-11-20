import {
  Inject,
  Injectable,
  Logger,
  Optional,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { Observable, throwError } from 'rxjs';
import { IS_PUBLIC_KEY } from '../../auth/public.decorator';
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  CLIENT_SUPPORT_POLICY_LOAD,
  decideClientVersion,
  loadClientSupportPolicy,
  readClientIdentity,
  type ClientSupportPolicyLoad,
} from '../client-support-policy.helper';

/**
 * Feature 35 FR-016 / US-35.6 (O-35-1, O-35-2, O-35-4). Global interceptor,
 * registered in AppModule before IdempotencyInterceptor, so it runs after
 * every guard and before any handler, idempotency reservation or business
 * effect. All policy logic lives in client-support-policy.helper.ts.
 *
 * - Verified, live policy + out-of-window WEB build on a protected route:
 *   CLIENT.VERSION.UNSUPPORTED (426), retryable false, safe_details limited to
 *   the minimum supported build and the allowlisted update target.
 * - Build inside a declared deprecation period: Deprecation, Sunset and Link
 *   headers on the response (API_DESIGN_SPEC section 5).
 * - Native: verdict logged only (forced update disabled until the signed
 *   app-support policy ADR is accepted).
 * - No policy, or a policy whose digest/signature does not verify: nobody is
 *   refused; the verdict is logged as unverified (Rollout order step 1).
 */
@Injectable()
export class ClientVersionInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ClientVersionInterceptor.name);
  private readonly load: ClientSupportPolicyLoad;

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(CLIENT_SUPPORT_POLICY_LOAD)
    load?: ClientSupportPolicyLoad,
  ) {
    this.load = load ?? loadClientSupportPolicy(process.env);
    if (this.load.state !== 'verified') {
      const reason =
        this.load.state === 'unverified' ? this.load.reason : 'absent';
      this.logger.warn(
        `client support policy ${reason}: report-only, no refusal`,
      );
    }
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const targets = [context.getHandler(), context.getClass()];
    const exempt =
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ===
        true ||
      this.reflector.getAllAndOverride<boolean>(
        RELEASE_AUTHORITY_PROBE_KEY,
        targets,
      ) === true;
    const identity = readClientIdentity(
      request.headers,
      hasValidatedBffPrincipal(request as { user?: unknown }),
    );
    const decision = decideClientVersion(
      this.load,
      identity,
      new Date(),
      !exempt,
    );

    if (decision.action === 'refuse') {
      // Client tuple only: no principal, tenant, token or payload is logged.
      this.logger.warn(
        `client version refused: ${identity?.kind}/${identity?.platform}/${identity?.channel} build=${identity?.build}`,
      );
      return throwError(
        () =>
          new DomainException(
            ErrorCode.CLIENT_VERSION_UNSUPPORTED,
            'This client version is no longer supported; update required',
            { retryable: false, safe_details: decision.safeDetails },
          ),
      );
    }
    if (decision.action === 'deprecate') {
      const response = http.getResponse<Response>();
      for (const [name, value] of Object.entries(decision.headers)) {
        response.setHeader(name, value);
      }
    } else if (decision.report) {
      const r = decision.report;
      const log = r.reason === 'policy_absent' ? 'debug' : 'log';
      this.logger[log](
        `client version verdict (${r.verified ? 'verified' : 'unverified'}, ${r.reason}): ${r.outcome ?? 'n/a'} ${identity?.kind}/${identity?.platform}/${identity?.channel} build=${identity?.build}`,
      );
    }
    return next.handle();
  }
}
