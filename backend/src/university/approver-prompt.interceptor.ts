import {
  type CallHandler,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { catchError, throwError } from 'rxjs';

const INVITE =
  'No approver named yet. Invite a person and name them as an approver.';

/** FR-027: the shared approver check puts `family` and `next_action` beside the
 * code, where the error filter drops them. These routes restate the refusal so
 * that the invite-and-name prompt reaches the screen. The top-level fields stay
 * for callers that read the exception itself.
 */
export function withApproverPrompt(error: unknown): unknown {
  if (!(error instanceof ForbiddenException)) return error;
  const body = error.getResponse();
  if (
    typeof body !== 'object' ||
    !('code' in body) ||
    body.code !== 'APPROVER_NOT_NAMED_YET' ||
    !('family' in body)
  )
    return error;
  const next_action = 'invite_and_name_approver';
  return Object.assign(
    new ForbiddenException({
      code: 'APPROVER_NOT_NAMED_YET',
      message: INVITE,
      family: body.family,
      next_action,
      details: { family: body.family, next_action },
    }),
    // The refusing transaction wrote nothing.
    { provenNoEffect: true as const },
  );
}

@Injectable()
export class ApproverPromptInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() => withApproverPrompt(error)),
        ),
      );
  }
}
