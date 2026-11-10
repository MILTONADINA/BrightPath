import { createHmac } from 'crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import { incrementRateLimit } from '../cache/postgres-throttler.queries';
import type { PrismaService } from '../prisma/prisma.service';

export interface BudgetLimit {
  max: number;
  windowMs: number;
}

/**
 * Counts one attempt against a subject (an address or a user) and reports
 * whether it is still within the window's limit. Counters are shared across
 * instances (SECURITY_SPEC 1.2) and keyed by subject, never by source.
 */
export interface BffAttemptBudget {
  allow(scope: string, subject: string, limit: BudgetLimit): Promise<boolean>;
}

/** feature-05 FR-013: three issuances per account and purpose per hour. */
export const RECOVERY_REQUEST_BUDGET: BudgetLimit = {
  max: 3,
  windowMs: 3_600_000,
};
/** feature-34: five code or step-up attempts per 15 minutes per subject. */
export const CODE_ATTEMPT_BUDGET: BudgetLimit = { max: 5, windowMs: 900_000 };

const unavailable = () =>
  new ServiceUnavailableException({
    code: 'ATTEMPT_LIMIT_UNAVAILABLE',
    message: 'Request limits could not be verified. Please try again.',
  });

/**
 * Postgres-backed budget on the shared rate_limit counter. The subject is
 * HMAC-keyed with the server secret before it is stored, so the counter table
 * never holds a readable address or user id. A missing secret or a counter
 * fault fails closed with 503 (INV-TRUTH-001: never a fabricated count).
 */
export function postgresAttemptBudget(
  db: Pick<PrismaService, '$queryRaw'>,
): BffAttemptBudget {
  return {
    allow: async (scope, subject, limit) => {
      const secret = process.env.ENCRYPTION_KEY;
      if (!secret) throw unavailable();
      const digest = createHmac('sha256', secret)
        .update(scope)
        .update('\u0000')
        .update(subject)
        .digest('hex');
      const windowStart = Math.floor(Date.now() / limit.windowMs);
      const expiresAt = new Date((windowStart + 2) * limit.windowMs);
      try {
        const rows = await incrementRateLimit(db, {
          identifier: `bff-budget:${digest}`,
          windowStart,
          expiresAt,
          limit: limit.max,
          blockMs: limit.windowMs,
        });
        const row = rows[0];
        return (
          row !== undefined &&
          Number(row.count) <= limit.max &&
          !row.blocked_until
        );
      } catch {
        throw unavailable();
      }
    },
  };
}
