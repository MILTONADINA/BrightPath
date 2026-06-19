import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';

/**
 * SSRF guard utilities.
 *
 * Server-side fetches of caller-supplied URLs are a classic SSRF vector: a
 * crafted URL can target internal services or the cloud metadata endpoint
 * (169.254.169.254) to exfiltrate credentials. These helpers reject any URL
 * that is not https and whose host resolves to a loopback / private / link-local
 * / metadata address.
 *
 * Extracted from the SMTP SSRF guard in
 * integrations-messaging-test.service.ts so both call sites share one
 * implementation.
 */

/** Returns true for a loopback / private / link-local / metadata IPv4. */
export function isBlockedIpv4(address: string): boolean {
  const parts = address.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
  const [a, b] = parts;
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local + metadata
  if (a === 0) return true; // 0.0.0.0/8 "this host"
  return false;
}

/** Returns true for a loopback / unique-local / link-local IPv6. */
export function isBlockedIpv6(address: string): boolean {
  const normalized = address.toLowerCase().split('%')[0];
  if (normalized === '::1' || normalized === '::') return true; // loopback / unspecified
  // IPv4-mapped (::ffff:a.b.c.d) — validate the embedded IPv4.
  const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isBlockedIpv4(mapped[1]);
  if (normalized.startsWith('fe80')) return true; // fe80::/10 link-local
  // fc00::/7 unique-local (fc.. and fd..)
  const firstByte = parseInt(normalized.split(':')[0].padStart(4, '0'), 16);
  if ((firstByte & 0xfe00) === 0xfc00) return true;
  return false;
}

/** Returns true for loopback / private / link-local / metadata addresses. */
export function isBlockedAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return isBlockedIpv4(address);
  if (version === 6) return isBlockedIpv6(address);
  return true; // unparseable — fail closed
}

/**
 * Validate a caller-supplied URL before fetching it (SSRF guard):
 *  1. require https (reject http and all other schemes);
 *  2. DNS-resolve the host and reject if ANY resolved A/AAAA address is
 *     private / loopback / link-local / metadata.
 *
 * Throws an Error with a clear message on a blocked URL. Returns the parsed URL
 * on success so the caller can reuse it.
 */
export async function assertSafeFetchUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('Blocked URL: malformed');
  }

  if (url.protocol !== 'https:') {
    throw new Error(
      `Blocked URL: scheme "${url.protocol}" is not allowed (https only)`,
    );
  }

  const host = url.hostname;

  // IP literal in the host — block directly without a DNS lookup.
  if (isIP(host)) {
    if (isBlockedAddress(host)) {
      throw new Error(
        `Blocked URL: host resolves to a private address ${host}`,
      );
    }
    return url;
  }

  // Resolve the name and reject if ANY address is unsafe (covers DNS records
  // that point at internal ranges / the metadata endpoint).
  const addresses = await dns.lookup(host, { all: true });
  if (addresses.length === 0) {
    throw new Error(`Blocked URL: host ${host} did not resolve`);
  }
  for (const { address } of addresses) {
    if (isBlockedAddress(address)) {
      throw new Error(
        `Blocked URL: host ${host} resolves to a private address ${address}`,
      );
    }
  }

  return url;
}
