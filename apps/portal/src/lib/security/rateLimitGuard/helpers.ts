import { rateLimitGuard } from "./guard";
import type { RateLimitResult } from "./types";

// Utility functions for common use cases
export async function checkLoginRateLimit(ip: string, userAgent?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('login', { ip, userAgent });
}

export async function checkAPIRateLimit(userId: string, tenantId?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('api_per_user', { userId, tenantId });
}

export async function checkPaymentRateLimit(userId: string, ip?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('payment', { userId, ip });
}

export async function checkFileUploadRateLimit(userId: string, ip?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('file_upload', { userId, ip });
}

export async function checkSMSRateLimit(tenantId: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('sms_sending', { tenantId });
}

export async function checkEmailRateLimit(tenantId: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('email_sending', { tenantId });
}
