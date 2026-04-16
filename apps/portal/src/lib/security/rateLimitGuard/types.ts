export interface RateLimitRule {
  name: string;
  maxRequests: number;
  windowMs: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (context: RateLimitContext) => string;
  onLimitReached?: (context: RateLimitContext) => void;
}

export interface RateLimitContext {
  userId?: string;
  tenantId?: string;
  ip?: string;
  userAgent?: string;
  endpoint?: string;
  method?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfter?: number;
  rule: string;
}

// Rate limit error class
export class RateLimitExceededError extends Error {
  constructor(
    public rule: string,
    public retryAfter: number,
    public remaining: number
  ) {
    super(`Rate limit exceeded for ${rule}. Try again in ${retryAfter} seconds.`);
    this.name = 'RateLimitExceededError';
  }
}
