/**
 * Correlation ID Utilities
 * Ensures correlationId flows through all mutating actions for audit logging
 */

import { browserStore } from '@/lib/auth/durable-auth-storage';

/** Generate a correlation ID for tracking related operations. */
export function generateCorrelationId(): string {
  // SECURITY: Use crypto.randomUUID for correlation IDs to ensure uniqueness and security
  return `${Date.now()}-${crypto.randomUUID()}`;
}

/**
 * Get or create correlation ID from context
 */
export function getCorrelationId(): string {
  // Check if we're in a request context (e.g., from headers)
  if (typeof window !== 'undefined') {
    // In browser, check sessionStorage for existing correlation ID
    const existing = browserStore.getItem('correlationId');
    if (existing) {
      return existing;
    }

    // Generate new one and store it
    const newId = generateCorrelationId();
    browserStore.setItem('correlationId', newId);
    return newId;
  }

  // Server-side or fallback
  return generateCorrelationId();
}

/**
 * Set correlation ID in context
 */
export function setCorrelationId(id: string): void {
  if (typeof window !== 'undefined') {
    browserStore.setItem('correlationId', id);
  }
}

/**
 * Clear correlation ID from context
 */
export function clearCorrelationId(): void {
  if (typeof window !== 'undefined') {
    browserStore.removeItem('correlationId');
  }
}

/**
 * Create a mutation context with correlation ID
 */
export function createMutationContext(operation: string, metadata?: Record<string, unknown>) {
  const correlationId = getCorrelationId();

  return {
    correlationId,
    operation,
    timestamp: new Date().toISOString(),
    metadata: metadata || {},
  };
}
