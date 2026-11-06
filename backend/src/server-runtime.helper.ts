/**
 * Runtime settings for the long-running server (`dist/main.js`) and the
 * serverless entry. Pure functions over an env map so they are unit-testable
 * and so a misconfigured value fails the boot instead of silently degrading.
 */

/** Trusting more hops than this is never a real topology; reject it. */
const MAX_TRUST_PROXY_HOPS = 10;

export type SchedulerMode = 'vercel' | 'host-cron';

/**
 * Number of reverse-proxy hops that append to X-Forwarded-For between the
 * client and this process (Express `trust proxy` numeric form). Default 1 is
 * the Vercel / single-proxy shape. Set it to the real hop count for the
 * self-host topology (e.g. Cloudflare Tunnel -> Caddy -> Node). Never accepts
 * `true`/`all`: trusting every hop lets any client spoof req.ip.
 */
export function resolveTrustProxyHops(
  environment: Readonly<Record<string, string | undefined>>,
): number {
  const raw = environment.TRUST_PROXY_HOPS?.trim();
  if (raw === undefined || raw === '') return 1;
  if (!/^\d+$/.test(raw) || Number(raw) > MAX_TRUST_PROXY_HOPS) {
    throw new Error(
      `TRUST_PROXY_HOPS must be an integer from 0 to ${MAX_TRUST_PROXY_HOPS}`,
    );
  }
  return Number(raw);
}

/**
 * `vercel` (default) keeps the platform-scheduled Vercel Cron shape.
 * `host-cron` declares that scheduled jobs are run by the host crontab through
 * `dist/cli/run-cron.js`. The HTTP cron routes stay CronSecretGuard-protected
 * in both modes; this setting never opens them.
 */
export function resolveSchedulerMode(
  environment: Readonly<Record<string, string | undefined>>,
): SchedulerMode {
  const raw = environment.SCHEDULER_MODE?.trim();
  if (raw === undefined || raw === '' || raw === 'vercel') return 'vercel';
  if (raw === 'host-cron') return 'host-cron';
  throw new Error('SCHEDULER_MODE must be "vercel" or "host-cron"');
}
