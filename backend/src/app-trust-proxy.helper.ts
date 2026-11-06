import type { INestApplication } from '@nestjs/common';

/**
 * Behind one proxy (Vercel), trust exactly that hop: req.ip is then the address
 * the proxy appended (the RIGHTMOST X-Forwarded-For entry), never a value the
 * client typed into the header (INV-SEC-051). Without this the rate limiter
 * (ThrottlerGuard) and request logging key on the proxy IP, so every client
 * shares one bucket.
 */
export const TRUSTED_PROXY_HOPS = 1;

export function trustSingleProxyHop(app: INestApplication): void {
  const instance = app.getHttpAdapter?.()?.getInstance?.() as
    { set?: (k: string, v: unknown) => void } | undefined;
  instance?.set?.('trust proxy', TRUSTED_PROXY_HOPS);
}
