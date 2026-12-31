import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Observable } from 'rxjs';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';

type SnapshotRequest = Parameters<typeof requireRequestSnapshot>[0] & {
  user?: { sub?: string };
};

const proven = new AsyncLocalStorage<boolean>();

/** True only when this session's one snapshot proved a second factor. */
export function sessionSecondFactor(request: SnapshotRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === request.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** The factor of the request being handled; false outside a journey route. */
export function provenSecondFactor(): boolean {
  return proven.getStore() === true;
}

/**
 * Carries the session's proven factor to the handler's own grant read, so the
 * service decides with the same fact as the door. Never a client value.
 */
@Injectable()
export class AssetJourneySecondFactorInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const factor = sessionSecondFactor(context.switchToHttp().getRequest());
    return new Observable((subscriber) =>
      proven.run(factor, () => next.handle().subscribe(subscriber)),
    );
  }
}
