import { normalizeIp } from '@nestjs/throttler/dist/ip';

/**
 * G3.5 / SECURITY_SPEC 1.2: the client address used as an anonymous budget
 * key. It applies the same normalisation as the stock throttler tracker
 * (IPv4-mapped IPv6 to IPv4, IPv6 to its /64 prefix), so a client rotating
 * host bits inside one /64 shares one budget. The raw `req.ip` is never a
 * budget key on an anonymous ceremony route.
 */
export function clientAddressKey(req: {
  readonly ip?: string;
  readonly socket?: { readonly remoteAddress?: string } | null;
}): string {
  const address = req.ip || req.socket?.remoteAddress || 'unknown';
  return normalizeIp(address);
}
