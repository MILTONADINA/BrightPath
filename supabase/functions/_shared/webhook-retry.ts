/**
 * Webhook Retry Utility with Exponential Backoff
 * Handles transient failures in webhook processing
 */

export interface RetryConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

export interface RetryResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  attempts: number;
}

const DEFAULT_CONFIG: RetryConfig = {
  maxRetries: 5,
  initialDelayMs: 1000, // 1 second
  maxDelayMs: 30000, // 30 seconds
  backoffMultiplier: 2,
};

/**
 * Check if error is transient and should be retried
 */
function isTransientError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const message = error.message.toLowerCase();

  // Network errors
  if (message.includes('timeout') ||
      message.includes('connection') ||
      message.includes('network') ||
      message.includes('econnreset') ||
      message.includes('enotfound')) {
    return true;
  }

  // Database errors
  if (message.includes('lock') ||
      message.includes('deadlock') ||
      message.includes('temporary') ||
      message.includes('too many connections')) {
    return true;
  }

  // Rate limiting
  if (message.includes('rate limit') || message.includes('429')) {
    return true;
  }

  return false;
}

/**
 * Calculate delay for next retry using exponential backoff with jitter
 */
function calculateDelay(attempt: number, config: RetryConfig): number {
  const exponentialDelay = config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt);
  const cappedDelay = Math.min(exponentialDelay, config.maxDelayMs);

  // Add jitter (±20%) to prevent thundering herd
  const jitter = cappedDelay * 0.2 * (Math.random() - 0.5);

  return Math.floor(cappedDelay + jitter);
}

/**
 * Execute function with retry and exponential backoff
 * @param fn Function to execute
 * @param config Retry configuration
 * @returns Result with success status and attempts count
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {}
): Promise<RetryResult<T>> {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  let lastError: Error | undefined;
  let attempts = 0;

  for (let i = 0; i <= finalConfig.maxRetries; i++) {
    attempts = i + 1;

    try {
      const result = await fn();
      return { success: true, result, attempts };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry if it's not a transient error
      if (!isTransientError(error)) {
        console.error(`Non-transient error, not retrying:`, lastError.message);
        return { success: false, error: lastError, attempts };
      }

      // Don't retry if we've exhausted attempts
      if (i === finalConfig.maxRetries) {
        console.error(`Max retries (${finalConfig.maxRetries}) exhausted`);
        return { success: false, error: lastError, attempts };
      }

      // Calculate and wait for backoff delay
      const delay = calculateDelay(i, finalConfig);
      console.warn(`Attempt ${i + 1} failed, retrying in ${delay}ms...`, {
        error: lastError.message,
        nextAttempt: i + 2,
      });

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  // Should never reach here, but TypeScript doesn't know that
  return {
    success: false,
    error: lastError || new Error('Unknown error'),
    attempts,
  };
}

/**
 * Wrapper for webhook processing with retry logic
 * Logs retry attempts and final status
 */
export async function processWebhookWithRetry<T>(
  webhookId: string,
  processFn: () => Promise<T>,
  config?: Partial<RetryConfig>
): Promise<RetryResult<T>> {
  console.log(`Processing webhook ${webhookId}...`);

  const result = await withRetry(processFn, config);

  if (result.success) {
    console.log(`Webhook ${webhookId} processed successfully after ${result.attempts} attempt(s)`);
  } else {
    const errorMsg = result.error instanceof Error ? result.error.message : String(result.error);
    console.error(`Webhook ${webhookId} processing failed after ${result.attempts} attempt(s):`, errorMsg);
  }

  return result;
}

