import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Observable, catchError, throwError } from 'rxjs';

const CODE = /^[A-Z][A-Z0-9_]*(\.[A-Z0-9_]+)*$/;

function coded(code: string) {
  return { code, message: code };
}

/** Every person-registration refusal leaves with a stable code and a message.
 * Codes describe the request or the service, never whether an account exists. */
export function codedSignupRefusal(error: unknown): HttpException {
  if (error instanceof HttpException) {
    const body = error.getResponse();
    if (typeof body === 'object' && 'code' in body) return error;
    const text =
      typeof body === 'string' ? body : (body as { message?: unknown }).message;
    // Validation answers carry a field list; the global filter codes those.
    if (Array.isArray(text)) return error;
    const code =
      typeof text === 'string' && CODE.test(text)
        ? text
        : 'SIGNUP_REQUEST_REFUSED';
    return new HttpException(coded(code), error.getStatus());
  }
  const text = error instanceof Error ? error.message : '';
  const known = /^(SELF_)?SIGNUP_[A-Z_]+$/.test(text);
  if (!known) new Logger('SignupRefusal').error('unclassified signup failure');
  return new ServiceUnavailableException(
    coded(known ? text : 'SIGNUP_UNAVAILABLE'),
  );
}

@Injectable()
export class SignupRefusalInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() => codedSignupRefusal(error)),
        ),
      );
  }
}
