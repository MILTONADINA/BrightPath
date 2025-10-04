/**
 * Shared types for edge functions
 */

export type Environment = 'development' | 'staging' | 'production';

export interface EdgeConfig {
  env: Environment;
  allowedOrigin: string;
  mpesa: {
    authUrl: string;
    stkPushUrl: string;
    consumerKey: string;
    consumerSecret: string;
    shortcode: string;
    passkey: string;
    callbackUrl: string;
  };
  timeouts: {
    default: number;
    payment: number;
  };
  retry: {
    maxAttempts: number;
    baseDelay: number;
  };
  pagination: {
    defaultLimit: number;
    maxLimit: number;
  };
}

export interface StandardError {
  error: string;
  code?: string;
  details?: Record<string, unknown>;
}

export interface SuccessResponse<T = unknown> {
  success: true;
  data: T;
}

export type ApiResponse<T = unknown> = SuccessResponse<T> | StandardError;
