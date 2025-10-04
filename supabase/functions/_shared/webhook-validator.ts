/**
 * Webhook validation utilities for edge functions
 */

/**
 * Verify webhook signature using HMAC SHA-256
 */
export async function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const dataBuffer = encoder.encode(payload);
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, dataBuffer);
    
    const hashArray = Array.from(new Uint8Array(signatureBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return timingSafeEqual(hashHex, signature.toLowerCase());
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    return false;
  }
}

/**
 * Timing-safe string comparison
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
}

/**
 * Validate webhook timestamp to prevent replay attacks
 */
export function validateWebhookTimestamp(
  timestamp: number,
  toleranceSeconds: number = 300
): boolean {
  const now = Math.floor(Date.now() / 1000);
  const age = now - timestamp;
  
  return age >= 0 && age <= toleranceSeconds;
}

/**
 * Validate M-Pesa callback payload
 */
export function validateMpesaCallback(payload: any): { valid: boolean; error?: string } {
  if (!payload.TransID || !payload.TransAmount || !payload.MSISDN) {
    return { valid: false, error: 'Missing required M-Pesa fields' };
  }
  
  const amount = parseFloat(payload.TransAmount);
  if (isNaN(amount) || amount <= 0) {
    return { valid: false, error: 'Invalid transaction amount' };
  }
  
  return { valid: true };
}
