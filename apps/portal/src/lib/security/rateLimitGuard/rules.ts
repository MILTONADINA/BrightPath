import { prodConsole } from "@/lib/production-logger";
import { errorReporter } from "@/lib/monitoring/errorReporting";
import type { RateLimitRule } from "./types";

// Pre-defined rate limiting rules for different scenarios
export const RATE_LIMIT_RULES: Record<string, RateLimitRule> = {
  // Authentication attempts
  login: {
    name: 'login',
    maxRequests: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
    keyGenerator: (ctx) => `login:${ctx.ip || 'unknown'}`,
    onLimitReached: (ctx) => {
      prodConsole.warn('Login rate limit exceeded', { ip: ctx.ip, userAgent: ctx.userAgent });
      void errorReporter.reportError( // reportError catches its own errors
        new Error('Suspicious login activity detected'),
        {
          severity: 'medium',
          tags: { component: 'rate_limit', type: 'login' },
          extra: { ip: ctx.ip, userAgent: ctx.userAgent },
        }
      );
    },
  },

  // Password reset attempts
  password_reset: {
    name: 'password_reset',
    maxRequests: 3,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `pwd_reset:${ctx.ip || 'unknown'}`,
  },

  // API calls per user
  api_per_user: {
    name: 'api_per_user',
    maxRequests: 1000,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `api_user:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // API calls per tenant (for multi-tenant isolation)
  api_per_tenant: {
    name: 'api_per_tenant',
    maxRequests: 10000,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `api_tenant:${ctx.tenantId || 'unknown'}`,
  },

  // File upload attempts
  file_upload: {
    name: 'file_upload',
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `upload:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // Payment attempts
  payment: {
    name: 'payment',
    maxRequests: 5,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `payment:${ctx.userId || ctx.ip || 'unknown'}`,
    onLimitReached: (ctx) => {
      prodConsole.warn('Payment rate limit exceeded', { userId: ctx.userId, ip: ctx.ip });
      void errorReporter.reportError( // reportError catches its own errors
        new Error('Suspicious payment activity detected'),
        {
          severity: 'high',
          tags: { component: 'rate_limit', type: 'payment' },
          extra: { userId: ctx.userId, ip: ctx.ip },
        }
      );
    },
  },

  // SMS sending
  sms_sending: {
    name: 'sms_sending',
    maxRequests: 100,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `sms:${ctx.tenantId || 'unknown'}`,
  },

  // Email sending
  email_sending: {
    name: 'email_sending',
    maxRequests: 500,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `email:${ctx.tenantId || 'unknown'}`,
  },

  // Data export/download
  data_export: {
    name: 'data_export',
    maxRequests: 5,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `export:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // Bulk operations
  bulk_operation: {
    name: 'bulk_operation',
    maxRequests: 3,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `bulk:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // Search queries
  search: {
    name: 'search',
    maxRequests: 100,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `search:${ctx.userId || ctx.ip || 'unknown'}`,
  },
};
