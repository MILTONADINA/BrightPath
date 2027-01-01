import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Observable } from 'rxjs';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';

const acting = new AsyncLocalStorage<string>();

/** The school this request's session acts in, when it has a single one. */
export function moderationActingSchool(): string | undefined {
  return acting.getStore();
}

/**
 * features/feature-09 FR-024.d: the acting school narrows every read and update,
 * also for a person who holds the grant at two schools. A session with no single
 * acting school stays bounded by the case's school and the schools held.
 */
@Injectable()
export class ModerationActingSchoolInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    let school: string | null = null;
    try {
      school = requireRequestSnapshot(
        context.switchToHttp().getRequest<object>(),
      ).leafSchoolId;
    } catch {
      school = null;
    }
    if (!school) return next.handle();
    return new Observable((subscriber) =>
      acting.run(school, () => next.handle().subscribe(subscriber)),
    );
  }
}
