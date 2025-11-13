/**
 * Mock authentication utilities for testing payment webhooks without secrets
 * 
 * Enable with: MOCK_PAYMENTS=true
 * 
 * This allows tests to run without requiring real API keys or webhook secrets.
 */

export interface MockAuthConfig {
  allowedEventIds?: string[];
  allowedSignatures?: string[];
  rejectSignature?: boolean;
}

/**
 * Mock Stripe webhook signature verification
 * Used when MOCK_PAYMENTS=true to avoid requiring STRIPE_WEBHOOK_SECRET
 */
export function mockStripeVerifySignature(
  body: string,
  signature: string | null,
  config: MockAuthConfig = {}
): { valid: boolean; event?: unknown; error?: string } {
  if (config.rejectSignature || !signature) {
    return {
      valid: false,
      error: 'Invalid signature'
    };
  }

  // In mock mode, accept specific test signatures
  if (config.allowedSignatures && !config.allowedSignatures.includes(signature)) {
    return {
      valid: false,
      error: 'Invalid signature'
    };
  }

  try {
    const event = JSON.parse(body);
    
    // Check if event ID is in allowed list (for idempotency testing)
    if (config.allowedEventIds && !config.allowedEventIds.includes(event.id)) {
      return {
        valid: false,
        error: 'Event ID not allowed'
      };
    }

    return {
      valid: true,
      event
    };
  } catch (error) {
    return {
      valid: false,
      error: 'Invalid JSON'
    };
  }
}

/**
 * Mock HMAC signature verification
 * Used when MOCK_PAYMENTS=true to avoid requiring webhook secrets
 */
export function mockHmacVerifySignature(
  body: string,
  signature: string | null,
  timestamp: string | null,
  config: MockAuthConfig = {}
): { authenticated: boolean; error?: string; statusCode?: number } {
  // Check timestamp header present
  if (!timestamp) {
    return {
      authenticated: false,
      error: 'Missing timestamp',
      statusCode: 401
    };
  }
  
  // Check signature header present
  if (!signature) {
    return {
      authenticated: false,
      error: 'Missing signature',
      statusCode: 401
    };
  }

  // In mock mode, reject if configured
  if (config.rejectSignature) {
    return {
      authenticated: false,
      error: 'Invalid signature',
      statusCode: 401
    };
  }

  // Validate timestamp format
  const requestTime = parseInt(timestamp, 10);
  if (isNaN(requestTime)) {
    return {
      authenticated: false,
      error: 'Invalid timestamp format',
      statusCode: 401
    };
  }

  // In mock mode, accept test signatures
  if (config.allowedSignatures && !config.allowedSignatures.includes(signature)) {
    return {
      authenticated: false,
      error: 'Invalid signature',
      statusCode: 401
    };
  }

  return {
    authenticated: true
  };
}

/**
 * Generate mock test signature
 */
export function generateMockSignature(body: string): {
  signature: string;
  timestamp: string;
} {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  // Simple mock signature for testing
  const signature = `mock_sig_${timestamp}_${body.length}`;
  
  return { signature, timestamp };
}

/**
 * Check if mock mode is enabled
 */
export function isMockPaymentsEnabled(): boolean {
  return Deno.env.get('MOCK_PAYMENTS') === 'true';
}
