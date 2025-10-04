/**
 * Type-safe error handling utilities
 * Replaces `error: any` with proper error types throughout the codebase
 */

/**
 * Base error interface for application errors
 */
export interface AppError extends Error {
  code?: string;
  status?: number;
  details?: unknown;
}

/**
 * Supabase error interface
 */
export interface SupabaseError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

/**
 * Network/API error interface
 */
export interface NetworkError extends Error {
  status?: number;
  statusText?: string;
  response?: unknown;
}

/**
 * Validation error interface
 */
export interface ValidationError extends Error {
  field?: string;
  constraint?: string;
  value?: unknown;
}

/**
 * Type guard to check if error is a Supabase error
 */
export function isSupabaseError(error: unknown): error is SupabaseError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as any).message === 'string'
  );
}

/**
 * Type guard to check if error is a network error
 */
export function isNetworkError(error: unknown): error is NetworkError {
  return (
    error instanceof Error &&
    ('status' in error || 'statusText' in error)
  );
}

/**
 * Type guard to check if error is a validation error
 */
export function isValidationError(error: unknown): error is ValidationError {
  return (
    error instanceof Error &&
    'field' in error
  );
}

/**
 * Safely extract error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  
  if (typeof error === 'string') {
    return error;
  }
  
  if (isSupabaseError(error)) {
    return error.message;
  }
  
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String(error.message);
  }
  
  return 'An unknown error occurred';
}

/**
 * Safely extract error code from unknown error
 */
export function getErrorCode(error: unknown): string | undefined {
  if (isSupabaseError(error)) {
    return error.code;
  }
  
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String(error.code);
  }
  
  return undefined;
}

/**
 * Create a standardized error object from unknown error
 */
export function normalizeError(error: unknown): AppError {
  const message = getErrorMessage(error);
  const code = getErrorCode(error);
  
  const appError = new Error(message) as AppError;
  appError.code = code;
  
  if (isSupabaseError(error)) {
    appError.details = {
      hint: error.hint,
      details: error.details,
    };
  }
  
  if (isNetworkError(error)) {
    appError.status = error.status;
    appError.details = error.response;
  }
  
  return appError;
}

/**
 * Safe async error handler wrapper
 */
export async function safeAsync<T>(
  fn: () => Promise<T>,
  fallback?: T
): Promise<{ data: T | null; error: AppError | null }> {
  try {
    const data = await fn();
    return { data, error: null };
  } catch (error) {
    return {
      data: fallback ?? null,
      error: normalizeError(error),
    };
  }
}

/**
 * Assert that value is an error
 */
export function assertError(value: unknown): asserts value is Error {
  if (!(value instanceof Error)) {
    throw new TypeError('Value is not an Error instance');
  }
}

/**
 * Type for async function that might throw
 */
export type AsyncFunction<T> = () => Promise<T>;

/**
 * Type for error callback
 */
export type ErrorCallback = (error: AppError) => void;

/**
 * Retry configuration
 */
export interface RetryConfig {
  maxAttempts: number;
  delayMs: number;
  backoff?: boolean;
}

/**
 * Retry async operation with exponential backoff
 */
export async function retryAsync<T>(
  fn: AsyncFunction<T>,
  config: RetryConfig = { maxAttempts: 3, delayMs: 1000, backoff: true }
): Promise<T> {
  let lastError: AppError | null = null;
  
  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = normalizeError(error);
      
      if (attempt < config.maxAttempts) {
        const delay = config.backoff 
          ? config.delayMs * Math.pow(2, attempt - 1)
          : config.delayMs;
        
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
}
