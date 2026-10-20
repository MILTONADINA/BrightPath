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
 * Header read for the client address: `x-forwarded-for`, the only pattern
 * Supabase documents for hosted Edge Functions (the Auth rate-limits guide
 * forwards it). No Supabase document guarantees that any client-address header
 * is unforgeable on hosted Edge Functions, so this allowlist is DEFENCE IN
 * DEPTH ONLY. IT IS NOT AUTHENTICATION: the authentication control is the
 * server-side Daraja STK Push Query re-query (mpesa-stk-query.ts).
 *
 * Parsing rules (INV-SEC-036):
 *  1. All `x-forwarded-for` values are joined, split on commas, trimmed.
 *  2. Each proxy hop APPENDS the address of its TCP peer on the right, so
 *     entries to the LEFT of the trusted hops are client-supplied and are
 *     never consulted (the first token is attacker-controlled).
 *  3. With H trusted hops (MPESA_CALLBACK_TRUSTED_HOPS, default 1), the client
 *     address is the entry at index (length - H). A chain shorter than H, an
 *     empty token anywhere in the chain, or a non-IPv4 selected entry yields
 *     "" and the request is denied.
 *  4. H must be an integer 1..8; anything else is a misconfiguration (503).
 */
export const CLIENT_IP_HEADER = "x-forwarded-for";
export const TRUSTED_HOPS_ENV = "MPESA_CALLBACK_TRUSTED_HOPS";
const DEFAULT_TRUSTED_HOPS = 1;
const MAX_TRUSTED_HOPS = 8;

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

/** A prefix length of 0 (`0.0.0.0/0`, `::/0`, `x/00`) covers every address. */
function isAllowAll(entry: string): boolean {
  return /\/0+$/.test(entry);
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
    if (isAllowAll(entry)) {
      return { ok: false, reason: `allow-all prefix refused: ${entry}` };
    }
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

/** Parse the trusted-hop count; null when unusable. Unset => default. */
export function parseTrustedHops(
  raw: string | undefined | null,
): number | null {
  if (raw === undefined || raw === null || raw.trim() === "") {
    return DEFAULT_TRUSTED_HOPS;
  }
  if (!/^[1-9]\d?$/.test(raw.trim())) return null;
  const hops = Number(raw.trim());
  return hops <= MAX_TRUSTED_HOPS ? hops : null;
}

/** Client IP per the parsing rules above; "" when it cannot be determined. */
export function trustedClientIp(
  headers: Headers,
  hops: number = DEFAULT_TRUSTED_HOPS,
): string {
  const raw = headers.get(CLIENT_IP_HEADER);
  if (!raw) return "";
  const chain = raw.split(",").map((token) => token.trim());
  if (chain.some((token) => token === "")) return "";
  const selected = chain[chain.length - hops];
  if (selected === undefined) return "";
  return parseIpv4(selected) === null ? "" : selected;
}

/** Bounded, control-free rendering of an untrusted value for logs. */
export function safeLogValue(value: string, max = 64): string {
  let clean = "";
  for (const ch of value.slice(0, max)) {
    const code = ch.charCodeAt(0);
    clean += code < 0x20 || code === 0x7f ? "?" : ch;
  }
  return value.length > max ? `${clean}...` : clean;
}

export type SourceIpDecision =
  | { readonly kind: "allowed"; readonly ip: string }
  | { readonly kind: "denied"; readonly ip: string }
  | { readonly kind: "misconfigured"; readonly reason: string };

/** Single decision point used by the handler: config first, then the IP. */
export function decideSourceIp(
  headers: Headers,
  rawConfig: string | undefined | null,
  rawHops?: string | undefined | null,
): SourceIpDecision {
  const config = parseAllowlistConfig(rawConfig);
  if (!config.ok) return { kind: "misconfigured", reason: config.reason };
  const hops = parseTrustedHops(rawHops);
  if (hops === null) {
    return { kind: "misconfigured", reason: "invalid trusted hop count" };
  }
  const ip = trustedClientIp(headers, hops);
  return isIpAllowed(config, ip)
    ? { kind: "allowed", ip }
    : { kind: "denied", ip };
}

/** Startup validation of both settings; the handler re-checks per request. */
export function validateStartupConfig(
  rawConfig: string | undefined | null,
  rawHops?: string | undefined | null,
): { readonly ok: true } | { readonly ok: false; readonly reason: string } {
  const config = parseAllowlistConfig(rawConfig);
  if (!config.ok) return config;
  if (parseTrustedHops(rawHops) === null) {
    return { ok: false, reason: "invalid trusted hop count" };
  }
  return { ok: true };
}
