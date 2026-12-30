import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { BFF_ROUTE_MODE_KEY } from '../auth/bff-route-mode.decorator';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';

function isBffResponse(context: ExecutionContext): boolean {
  return (
    context.getType() === 'http' &&
    (Reflect.getMetadata(BFF_ROUTE_MODE_KEY, context.getHandler()) ??
      Reflect.getMetadata(BFF_ROUTE_MODE_KEY, context.getClass())) !== undefined
  );
}

/** INV-SEC-260: only BFF sessions need the outer final-wire ordering. */
@Injectable()
export class BffResponseFenceInterceptor implements NestInterceptor {
  constructor(private readonly fence: ReleaseAuthorityFenceInterceptor) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return isBffResponse(context)
      ? this.fence.intercept(context, next)
      : next.handle();
  }
}

/** Preserve the original application/scheduler composition for every other route. */
@Injectable()
export class ApplicationResponseFenceInterceptor implements NestInterceptor {
  constructor(private readonly fence: ReleaseAuthorityFenceInterceptor) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return isBffResponse(context)
      ? next.handle()
      : this.fence.intercept(context, next);
  }
}
