import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
  Type,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request, Response } from 'express';
import {
  RESPONSE_DTO_KEY,
  projectResponse,
  undeclaredResponseKeys,
} from '../validation/response-projection';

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

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  private readonly logger = new Logger(ResponseInterceptor.name);

  /** FR-006: project a result onto the route's declared response DTO. */
  private project(context: ExecutionContext, data: T): T {
    const handler =
      typeof context.getHandler === 'function'
        ? context.getHandler()
        : undefined;
    const dto = handler
      ? (Reflect.getMetadata(RESPONSE_DTO_KEY, handler) as
          Type<unknown> | undefined)
      : undefined;
    if (!dto) return data;
    const extra = undeclaredResponseKeys(dto, data);
    if (extra.length > 0) {
      // Names only, never values: a service returned more than its DTO.
      this.logger.warn(
        `response_contract_extra_fields dto=${dto.name} fields=${extra.join(',')}`,
      );
    }
    return projectResponse(dto, data) as T;
  }

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((handled: T): ApiResponse<T> => {
        const data = this.project(context, handled);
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
