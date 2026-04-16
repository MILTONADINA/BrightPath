export interface RetryOptions {
  maxRetries?: number;
  retryDelay?: number;
  exponentialBackoff?: boolean;
  onRetry?: (attempt: number) => void;
}

export interface ErrorRecoveryStrategy {
  canRecover: (error: unknown) => boolean;
  recover: (error: unknown, options?: RetryOptions) => Promise<unknown>;
  shouldRetry: (error: unknown, attempt: number, maxRetries: number) => boolean;
}
