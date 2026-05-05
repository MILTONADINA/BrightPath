import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';

/**
 * Idempotency Interceptor (Batch 6.5)
 *
 * Prevents duplicate mutations by caching responses keyed by X-Idempotency-Key header.
 * Uses an in-memory cache (replace with Redis in production for multi-instance).
 *
 * Usage: Client sends `X-Idempotency-Key: <uuid>` header on POST/PATCH/DELETE requests.
 * If the same key is sent again within 24 hours, the cached response is returned.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);
  private readonly cache = new Map<
    string,
    { response: unknown; timestamp: number }
  >();
  private readonly TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const headerVal = request.headers['x-idempotency-key'];
    const key = Array.isArray(headerVal) ? headerVal[0] : headerVal;

    // Only apply to mutation methods
    if (!key || !['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method)) {
      return next.handle();
    }

    // Check cache
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.TTL_MS) {
      this.logger.debug(`Idempotency cache hit: ${key}`);
      return of(cached.response);
    }

    // Execute and cache
    return next.handle().pipe(
      tap((response) => {
        this.cache.set(key, { response, timestamp: Date.now() });
        this.cleanup();
      }),
    );
  }

  /** Remove expired entries to prevent memory leak */
  private cleanup() {
    const now = Date.now();
    for (const [key, value] of this.cache) {
      if (now - value.timestamp > this.TTL_MS) {
        this.cache.delete(key);
      }
    }
  }
}
