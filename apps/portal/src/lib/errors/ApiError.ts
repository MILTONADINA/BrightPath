/**
 * API Error Classes
 * 
 * Domain-specific error types for wrapping database and API errors
 * with user-friendly messages and context.
 */

export type ErrorCode = 
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'DATABASE_ERROR'
  | 'UNKNOWN';

export interface ApiErrorContext {
  entity?: string;
  entityId?: string;
  operation?: string;
  [key: string]: unknown;
}

/**
 * Base API Error class for all domain errors
 */
export class ApiError extends Error {
  public readonly code: ErrorCode;
  public readonly originalError?: unknown;
  public readonly context?: ApiErrorContext;
  public readonly isRetryable: boolean;
  public readonly statusCode: number;

  constructor(
    message: string,
    code: ErrorCode = 'UNKNOWN',
    options?: {
      originalError?: unknown;
      context?: ApiErrorContext;
      isRetryable?: boolean;
      statusCode?: number;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.originalError = options?.originalError;
    this.context = options?.context;
    this.isRetryable = options?.isRetryable ?? false;
    this.statusCode = options?.statusCode ?? 500;
  }

  /**
   * Create an ApiError from a Supabase error response
   */
  static fromSupabase(
    error: { message: string; code?: string; details?: string; hint?: string },
    context?: string
  ): ApiError {
    const code = mapSupabaseCode(error.code);
    const message = context ? `${context}: ${error.message}` : error.message;
    
    return new ApiError(message, code, {
      originalError: error,
      context: { operation: context },
      isRetryable: code === 'NETWORK_ERROR' || code === 'RATE_LIMITED',
      statusCode: getStatusCode(code),
    });
  }

  /**
   * Create a not found error
   */
  static notFound(entity: string, id?: string): ApiError {
    return new ApiError(
      id ? `${entity} with ID ${id} not found` : `${entity} not found`,
      'NOT_FOUND',
      { context: { entity, entityId: id }, statusCode: 404 }
    );
  }

  /**
   * Create an unauthorized error
   */
  static unauthorized(message = 'Authentication required'): ApiError {
    return new ApiError(message, 'UNAUTHORIZED', { statusCode: 401 });
  }

  /**
   * Create a forbidden error
   */
  static forbidden(message = 'Permission denied'): ApiError {
    return new ApiError(message, 'FORBIDDEN', { statusCode: 403 });
  }

  /**
   * Create a validation error
   */
  static validation(message: string, field?: string): ApiError {
    return new ApiError(message, 'VALIDATION_ERROR', {
      context: { field },
      statusCode: 400,
    });
  }

  /**
   * Get user-friendly message
   */
  getUserMessage(): string {
    switch (this.code) {
      case 'NOT_FOUND':
        return this.context?.entity 
          ? `The requested ${this.context.entity} could not be found.`
          : 'The requested resource could not be found.';
      case 'UNAUTHORIZED':
        return 'Please sign in to continue.';
      case 'FORBIDDEN':
        return 'You do not have permission to perform this action.';
      case 'VALIDATION_ERROR':
        return this.message;
      case 'CONFLICT':
        return 'This operation conflicts with existing data.';
      case 'RATE_LIMITED':
        return 'Too many requests. Please wait a moment and try again.';
      case 'NETWORK_ERROR':
        return 'Network error. Please check your connection and try again.';
      case 'DATABASE_ERROR':
        return 'A database error occurred. Please try again later.';
      default:
        return 'An unexpected error occurred. Please try again.';
    }
  }

  /**
   * Convert to JSON for logging
   */
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      isRetryable: this.isRetryable,
      context: this.context,
      stack: this.stack,
    };
  }
}

/**
 * Map Supabase error codes to our domain codes
 */
function mapSupabaseCode(code?: string): ErrorCode {
  if (!code) return 'UNKNOWN';
  
  // PostgreSQL error codes
  if (code === '23505') return 'CONFLICT'; // unique violation
  if (code === '23503') return 'VALIDATION_ERROR'; // foreign key violation
  if (code === '42501') return 'FORBIDDEN'; // insufficient privilege
  if (code.startsWith('22')) return 'VALIDATION_ERROR'; // data exception
  if (code.startsWith('23')) return 'VALIDATION_ERROR'; // integrity constraint
  
  // Supabase/HTTP codes
  if (code === 'PGRST116') return 'NOT_FOUND';
  if (code === 'PGRST301') return 'VALIDATION_ERROR';
  if (code === '401' || code === 'invalid_token') return 'UNAUTHORIZED';
  // Feature 41 FR-006: the backend's bare-401 code and its legacy name both
  // mean "sign in".
  if (code === 'AUTH.SESSION.REQUIRED' || code === 'UNAUTHORIZED') return 'UNAUTHORIZED';
  if (code === '403') return 'FORBIDDEN';
  if (code === '429') return 'RATE_LIMITED';
  
  // Network errors
  if (code === 'NETWORK_ERROR' || code === 'ECONNREFUSED') return 'NETWORK_ERROR';
  
  return 'DATABASE_ERROR';
}

/**
 * Get HTTP status code for error code
 */
function getStatusCode(code: ErrorCode): number {
  switch (code) {
    case 'NOT_FOUND': return 404;
    case 'UNAUTHORIZED': return 401;
    case 'FORBIDDEN': return 403;
    case 'VALIDATION_ERROR': return 400;
    case 'CONFLICT': return 409;
    case 'RATE_LIMITED': return 429;
    case 'NETWORK_ERROR': return 503;
    default: return 500;
  }
}

/**
 * Type guard to check if error is an ApiError
 */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Wrap any error as an ApiError
 */
export function wrapError(error: unknown, context?: string): ApiError {
  if (isApiError(error)) return error;
  
  if (error instanceof Error) {
    // Check for Supabase-like error shape
    const supabaseError = error as { code?: string; details?: string };
    if (supabaseError.code) {
      return ApiError.fromSupabase(
        { message: error.message, code: supabaseError.code },
        context
      );
    }
    return new ApiError(error.message, 'UNKNOWN', {
      originalError: error,
      context: { operation: context },
    });
  }
  
  return new ApiError(
    String(error),
    'UNKNOWN',
    { originalError: error, context: { operation: context } }
  );
}
