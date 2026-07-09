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

/**
 * Expand an IPv6 literal to its 8 hextet values (0..0xffff), or null if it
 * cannot be parsed. Handles '::' compression and a trailing embedded IPv4
 * dotted-quad (::ffff:1.2.3.4). Normalising to hextets lets us catch a
 * hex-encoded loopback/metadata literal (e.g. ::ffff:7f00:1) that a
 * dotted-decimal-only match would miss.
 */
function expandIpv6(addr: string): number[] | null {
  const halves = addr.split('::');
  if (halves.length > 2) return null;
  const toGroups = (part: string): string[] => {
    if (!part) return [];
    const groups = part.split(':');
    const last = groups[groups.length - 1];
    // A trailing dotted-quad occupies the final two hextets.
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(last)) {
      const q = last.split('.').map(Number);
      if (q.some((n) => n > 255)) return groups; // invalid quad — leave as-is
      groups.pop();
      groups.push((((q[0] << 8) | q[1]) & 0xffff).toString(16));
      groups.push((((q[2] << 8) | q[3]) & 0xffff).toString(16));
    }
    return groups;
  };
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) return null;
  const groups: string[] = [...head, ...Array<string>(fill).fill('0'), ...tail];
  if (groups.length !== 8) return null;
  const nums = groups.map((g) => parseInt(g, 16));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) return null;
  return nums;
}

/** Returns true for a loopback / unique-local / link-local IPv6. */
export function isBlockedIpv6(address: string): boolean {
  const normalized = address.toLowerCase().split('%')[0];
  const groups = expandIpv6(normalized);
  if (!groups) return true; // unparseable — fail closed
  if (groups.every((g) => g === 0)) return true; // :: unspecified
  if (groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1) return true; // ::1
  // IPv4-mapped (::ffff:x) / IPv4-compatible (::x): the last 32 bits are an
  // embedded IPv4 in ANY notation (dotted OR hex) — validate it so a hex
  // loopback/metadata literal (::ffff:7f00:1, ::ffff:a9fe:a9fe) is caught.
  if (
    groups.slice(0, 5).every((g) => g === 0) &&
    (groups[5] === 0xffff || groups[5] === 0)
  ) {
    const a = groups[6] >> 8;
    const b = groups[6] & 0xff;
    const c = groups[7] >> 8;
    const d = groups[7] & 0xff;
    return isBlockedIpv4(`${a}.${b}.${c}.${d}`);
  }
  if ((groups[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((groups[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique-local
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
