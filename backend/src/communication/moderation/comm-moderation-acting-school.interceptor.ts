import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Observable } from 'rxjs';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';

const acting = new AsyncLocalStorage<{ school: string | null }>();

/**
 * The school this request's session acts in: null when a moderation route's
 * session has no single one, undefined outside a moderation route.
 */
export function moderationActingSchool(): string | null | undefined {
  return acting.getStore()?.school;
}

/**
 * features/feature-09 FR-024.d: the acting school narrows every read and update,
 * also for a person who holds the grant at two schools. Without a single acting
 * school, a holder at more than one school is refused.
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
    return new Observable((subscriber) =>
      acting.run({ school }, () => next.handle().subscribe(subscriber)),
    );
  }
}
