/**
 * Config-driven source-IP allowlist for provider callbacks (INV-SEC-036).
 *
 * The allowlist is operator configuration (a comma/whitespace separated CIDR
 * list), never a literal in function source, so a provider network change is a
 * secret/env rotation rather than an emergency code deploy. Every failure mode
 * is closed: unset, empty, or ANY malformed entry yields no allowlist at all.
 *
 * IPv4 only. Safaricom publishes IPv4 ranges; an IPv6 entry is rejected as
 * malformed rather than silently ignored, and a non-IPv4 client address never
 * matches.
 */

/**
 * Header read for the client address. Cloudflare documents that CF-Connecting-IP
 * carries the address of the client connecting to Cloudflare's edge
 * (https://developers.cloudflare.com/fundamentals/reference/http-headers/,
 * read 2026-10-19). UNVERIFIED: no Supabase document found 2026-10-19 states
 * that hosted Edge Functions are fronted by Cloudflare or that this header is
 * present and overwritten. Absent header => every callback is denied (fail
 * closed); a forgeable header would weaken only this layer. The runbook
 * requires a captured real request before this layer is relied on.
 */
export const TRUSTED_CLIENT_IP_HEADER = "cf-connecting-ip";

export interface Ipv4Cidr {
  readonly base: number;
  readonly mask: number;
}

export type AllowlistConfig =
  | { readonly ok: true; readonly cidrs: readonly Ipv4Cidr[] }
  | { readonly ok: false; readonly reason: string };

const OCTET = /^(0|[1-9]\d{0,2})$/;

/** Parse a dotted-quad into an unsigned 32-bit integer, or null. */
export function parseIpv4(text: string): number | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!OCTET.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value;
}

function parseCidr(entry: string): Ipv4Cidr | null {
  const slash = entry.indexOf("/");
  const addressText = slash === -1 ? entry : entry.slice(0, slash);
  const address = parseIpv4(addressText);
  if (address === null) return null;
  let prefix = 32;
  if (slash !== -1) {
    const prefixText = entry.slice(slash + 1);
    if (!/^\d{1,2}$/.test(prefixText)) return null;
    prefix = Number(prefixText);
    if (prefix > 32) return null;
    // /0 matches every address, i.e. no check at all: refuse it (fail closed).
    if (prefix === 0) return null;
  }
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  // Host bits set in a network address are an operator typo; refuse rather
  // than silently widen or narrow the allowed range.
  if (((address & mask) >>> 0) !== address) return null;
  return { base: address, mask };
}

/** Parse the env value. Fails closed on unset, empty, or any bad entry. */
export function parseAllowlistConfig(
  raw: string | undefined | null,
): AllowlistConfig {
  if (raw === undefined || raw === null) {
    return { ok: false, reason: "allowlist is not configured" };
  }
  const entries = raw.split(/[,\s]+/).filter((entry) => entry.length > 0);
  if (entries.length === 0) {
    return { ok: false, reason: "allowlist is empty" };
  }
  const cidrs: Ipv4Cidr[] = [];
  for (const entry of entries) {
    const cidr = parseCidr(entry);
    if (!cidr) {
      return { ok: false, reason: `invalid CIDR entry: ${entry}` };
    }
    cidrs.push(cidr);
  }
  return { ok: true, cidrs };
}

/** True only when `ip` is a valid IPv4 address inside a configured range. */
export function isIpAllowed(
  config: AllowlistConfig,
  ip: string | null | undefined,
): boolean {
  if (!config.ok || !ip) return false;
  const address = parseIpv4(ip.trim());
  if (address === null) return false;
  return config.cidrs.some((c) => ((address & c.mask) >>> 0) === c.base);
}

/**
 * Client IP from the single platform-written header. X-Forwarded-For and
 * X-Real-IP are deliberately never read: a caller can send them, so any value
 * taken from them (first token or last) is attacker-influenced.
 */
export function trustedClientIp(headers: Headers): string {
  return headers.get(TRUSTED_CLIENT_IP_HEADER)?.trim() ?? "";
}

export type SourceIpDecision =
  | { readonly kind: "allowed"; readonly ip: string }
  | { readonly kind: "denied"; readonly ip: string }
  | { readonly kind: "misconfigured"; readonly reason: string };

/** Single decision point used by the handler: config first, then the IP. */
export function decideSourceIp(
  headers: Headers,
  rawConfig: string | undefined | null,
): SourceIpDecision {
  const config = parseAllowlistConfig(rawConfig);
  if (!config.ok) return { kind: "misconfigured", reason: config.reason };
  const ip = trustedClientIp(headers);
  return isIpAllowed(config, ip)
    ? { kind: "allowed", ip }
    : { kind: "denied", ip };
}
