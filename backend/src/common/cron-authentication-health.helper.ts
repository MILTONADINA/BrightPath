import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';

/** Shared presence rule; never returns a blank credential to the guard. */
export function configuredCronSecret(): string | undefined {
  const secret = process.env.CRON_SECRET;
  return secret?.trim() ? secret : undefined;
}

/** Readiness, not liveness: scheduled work cannot authenticate without this. */
export function cronAuthenticationHealth(): {
  status: 'up' | 'down';
  finding?: string;
} {
  return isReleaseRestrictedRuntime(process.env) && !configuredCronSecret()
    ? { status: 'down', finding: 'CRON_SECRET_NOT_CONFIGURED' }
    : { status: 'up' };
}

export type CronAuthenticationHealthCheck = typeof cronAuthenticationHealth;
