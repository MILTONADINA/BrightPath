import {
  Inject,
  Injectable,
  Optional,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { concatMap, defer, from, type Observable } from 'rxjs';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationGuard } from './purpose-elevation.guard';
import type { PurposeElevationRuntime } from './purpose-elevation.helper';

/**
 * INV-SEC-276: the global purpose-elevation (step-up) stage runs AFTER every
 * guard (global release admission, credential channel, throttling,
 * subscription, password, MFA, lifecycle, and every controller and route
 * guard: release gates, RolesGuard, school capability, reauth) and before
 * every other application interceptor, pipe and handler. A caller that a
 * release gate or an authorization guard refuses is told that refusal, never
 * AUTH.ELEVATION.REQUIRED, so a disabled route no longer reveals which
 * ceremony it needs. The decision itself is PurposeElevationGuard's, unchanged:
 * the set of admitted requests is the same; only the refusal a caller who
 * was refused anyway sees can change. Registered as the APP_INTERCEPTOR
 * directly after the BFF response fence (app.module.ts), so no idempotency
 * key is reserved and no device claim or version check runs before it.
 */
@Injectable()
export class PurposeElevationInterceptor implements NestInterceptor {
  private readonly stage: PurposeElevationGuard;

  constructor(
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    runtime: PurposeElevationRuntime | null = null,
  ) {
    this.stage = new PurposeElevationGuard(runtime);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return defer(() => from(this.stage.canActivate(context))).pipe(
      concatMap(() => next.handle()),
    );
  }
}
