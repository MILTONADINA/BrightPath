import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request, Response } from 'express';

/**
 * Standard API Response Format
 * Aligns with BLUEPRINT section 14 - API patterns
 */
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  message?: string;
  meta?: {
    /**
     * Size of the WHOLE matching set. INV-TRUTH-004: only a handler that
     * counted the set may publish this — the envelope never infers it.
     */
    total?: number;
    /** Items carried by THIS response. Never a completeness claim. */
    count?: number;
    page?: number;
    limit?: number;
    timestamp?: string;
  };
}

/**
 * Feature 79 FR-009 / US-79.3: the Cache-Control value every API response gets
 * from the global middleware in `app-setup.ts`. It is exported here so that the
 * middleware and this interceptor share one value.
 */
export const SENSITIVE_NO_STORE_CACHE_CONTROL =
  'no-store, no-cache, must-revalidate, proxy-revalidate';

function isAuthenticatedRequest(request: Request): boolean {
  const withUser = request as Request & { user?: unknown };
  if (withUser.user) return true;
  const authorization = request.headers?.authorization;
  return typeof authorization === 'string' && authorization.trim() !== '';
}

/**
 * Keep `no-store` on authenticated (sensitive) responses. The global
 * middleware already sets it on every response, so in the normal case this
 * does nothing. It re-asserts the value only when a handler (`@Header()` or
 * `res.setHeader`) loosened Cache-Control on an authenticated response.
 * Unauthenticated public responses keep whatever policy their handler chose.
 * The deployed-response evidence check (FR-011) judges that policy, not this
 * interceptor.
 */
export function enforceSensitiveNoStore(
  request: Request,
  response: Response,
): void {
  if (!isAuthenticatedRequest(request)) return;
  if (response.headersSent) return;
  if (typeof response.setHeader !== 'function') return;
  const current =
    typeof response.getHeader === 'function'
      ? response.getHeader('Cache-Control')
      : undefined;
  const value = Array.isArray(current)
    ? current.join(',')
    : current === undefined || current === null
      ? ''
      : String(current);
  if (/\bno-store\b/i.test(value)) return;
  response.setHeader('Cache-Control', SENSITIVE_NO_STORE_CACHE_CONTROL);
  response.setHeader('Pragma', 'no-cache');
  response.setHeader('Surrogate-Control', 'no-store');
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((data: T): ApiResponse<T> => {
        // Runs after the handler, and therefore after any `@Header()` or
        // `res.setHeader` it applied, and before the body is written.
        enforceSensitiveNoStore(request, response);

        // If data is already in the expected format, return as-is
        if (data && typeof data === 'object' && 'success' in (data as object)) {
          return data as unknown as ApiResponse<T>;
        }

        // Determine if this is a list response (has pagination metadata)
        const isListResponse =
          Array.isArray(data) || (data && 'items' in (data as object));

        // Build standard response
        const apiResponse: ApiResponse<T> = {
          success: true,
          data: data ?? null,
          meta: {
            timestamp: new Date().toISOString(),
          },
        };

        // INV-TRUTH-004: this interceptor sees ONE array, never the query that
        // produced it. Hundreds of handlers end in `take: 100/200/500/1000`,
        // so `total: data.length` published the page size as the tenant's
        // total — a positively false completeness claim, worse than silence,
        // and one the OpenAPI-generated Dart SDK reads as authoritative.
        // `count` states only what is provably true: how many items are in
        // this response. A handler that actually counted the set supplies its
        // own `{ data, meta }` object, which takes the branch above untouched.
        if (isListResponse && Array.isArray(data)) {
          apiResponse.meta = {
            ...apiResponse.meta,
            count: data.length,
          };
        }

        // Add custom message based on HTTP method
        const method = request.method;
        const statusCode = response.statusCode;

        if (statusCode === 201) {
          apiResponse.message = 'Created successfully';
        } else if (method === 'DELETE') {
          apiResponse.message = 'Deleted successfully';
        } else if (method === 'PATCH' || method === 'PUT') {
          apiResponse.message = 'Updated successfully';
        }

        return apiResponse;
      }),
    );
  }
}
