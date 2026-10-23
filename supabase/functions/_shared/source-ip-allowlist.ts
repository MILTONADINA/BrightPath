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
 * matches. That includes an IPv4-mapped IPv6 client (`::ffff:a.b.c.d`): it is
 * DENIED, not unwrapped. A deployment whose proxy presents Safaricom as IPv6
 * or mapped therefore needs the proxy fixed; the list cannot express it.
 *
 * Breadth guard (INV-SEC-036): an allowlist names Safaricom's published
 * callback hosts, so the parser refuses anything broader than a provider
 * range could be: a prefix shorter than /16, any range that touches
 * non-public space (private, loopback, link-local, CGNAT, multicast,
 * reserved), a list whose union exceeds 2^17 addresses, and every cover of
 * the whole IPv4 space (reported as allow-all).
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

const PREFIX = /^(0|[1-9]\d?)$/;

/**
 * Network mask for a prefix length. JS shifts count modulo 32, so a naive
 * `0xffffffff << (32 - 0)` yields a /32 mask for /0; a /0 mask is 0.
 */
export function prefixMask(prefix: number): number {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}
const ALL_IPV4 = 0x100000000;
/** Shortest prefix accepted: a /16 is 65,536 addresses. */
export const MIN_PREFIX_LENGTH = 16;
/**
 * Largest union of all configured ranges: 2^17 addresses (two /16s), enough
 * for an old-plus-new rotation of a provider's published ranges.
 */
export const MAX_TOTAL_ADDRESSES = 1 << 17;

/** Non-public IPv4 space; a provider callback never originates here. */
const NON_PUBLIC: readonly (readonly [string, number])[] = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation (TEST-NET-1)
  ["192.88.99.0", 24], // deprecated 6to4 relay anycast (RFC 7526)
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation (TEST-NET-2)
  ["203.0.113.0", 24], // documentation (TEST-NET-3)
  ["224.0.0.0", 3], // multicast and reserved (224/4, 240/4)
];

function rangeOf(c: Ipv4Cidr): readonly [number, number] {
  return [c.base, c.base + (~c.mask >>> 0)];
}

function touchesNonPublic(c: Ipv4Cidr): boolean {
  const [start, end] = rangeOf(c);
  return NON_PUBLIC.some(([text, prefix]) => {
    const base = parseIpv4(text) as number;
    const last = base + (~prefixMask(prefix) >>> 0);
    return start <= last && end >= base;
  });
}

/** Number of distinct addresses covered by the union of the ranges. */
function unionSize(cidrs: readonly Ipv4Cidr[]): number {
  const ranges = cidrs.map(rangeOf).sort((a, b) => a[0] - b[0]);
  let total = 0;
  let next = 0;
  for (const [start, end] of ranges) {
    const from = Math.max(start, next);
    if (end + 1 > from) total += end + 1 - from;
    next = Math.max(next, end + 1);
  }
  return total;
}

function breadthProblem(entry: string, c: Ipv4Cidr): string | null {
  const prefix = 32 - Math.log2((~c.mask >>> 0) + 1);
  if (prefix < MIN_PREFIX_LENGTH) {
    return `range too broad (shorter than /${MIN_PREFIX_LENGTH}): ${
      safeLogValue(entry)
    }`;
  }
  if (touchesNonPublic(c)) {
    return `non-public range refused: ${safeLogValue(entry)}`;
  }
  return null;
}

/**
 * A `/0` prefix (`0.0.0.0/0`, `::/0`, `x/00`) covers every address. The prefix
 * text after the last `/` is read as a number rather than pattern-matched on
 * the whole entry, so every spelling of zero is caught.
 */
function isAllowAll(entry: string): boolean {
  const prefixText = entry.slice(entry.lastIndexOf("/") + 1);
  return entry.includes("/") && /^\d+$/.test(prefixText) &&
    Number(prefixText) === 0;
}

/**
 * True when the union of the ranges covers every IPv4 address, e.g. the split
 * pair `0.0.0.0/1,128.0.0.0/1`. Such a list is allow-all in disguise.
 */
function coversAllIpv4(cidrs: readonly Ipv4Cidr[]): boolean {
  const ranges = cidrs
    .map(rangeOf)
    .sort((a, b) => a[0] - b[0]);
  let next = 0;
  for (const [start, end] of ranges) {
    if (start > next) return false;
    next = Math.max(next, end + 1);
  }
  return next >= ALL_IPV4;
}

function parseCidr(entry: string): Ipv4Cidr | null {
  const slash = entry.indexOf("/");
  const addressText = slash === -1 ? entry : entry.slice(0, slash);
  const address = parseIpv4(addressText);
  if (address === null) return null;
  let prefix = 32;
  if (slash !== -1) {
    const prefixText = entry.slice(slash + 1);
    // Canonical decimal only: `/08` and `/01` are operator typos, not ranges.
    if (!PREFIX.test(prefixText)) return null;
    prefix = Number(prefixText);
    if (prefix > 32) return null;
    // A /0 never reaches here: parseAllowlistConfig refuses it as allow-all.
  }
  const mask = prefixMask(prefix);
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
      return {
        ok: false,
        reason: `allow-all prefix refused: ${safeLogValue(entry)}`,
      };
    }
    const cidr = parseCidr(entry);
    if (!cidr) {
      return {
        ok: false,
        reason: `invalid CIDR entry: ${safeLogValue(entry)}`,
      };
    }
    cidrs.push(cidr);
  }
  // Whole-space covers are reported as allow-all before the breadth guard
  // names an individual entry.
  if (coversAllIpv4(cidrs)) {
    return {
      ok: false,
      reason: "allow-all: ranges together cover every IPv4 address",
    };
  }
  for (const [index, cidr] of cidrs.entries()) {
    const problem = breadthProblem(entries[index], cidr);
    if (problem) return { ok: false, reason: problem };
  }
  if (unionSize(cidrs) > MAX_TOTAL_ADDRESSES) {
    return {
      ok: false,
      reason: `ranges together exceed ${MAX_TOTAL_ADDRESSES} addresses`,
    };
  }
  return { ok: true, cidrs };
}

/** True only when `ip` is a valid IPv4 address inside a configured range. */
export function isIpAllowed(
  config: AllowlistConfig,
  ip: string | null | undefined,
): boolean {
  if (!config.ok || !ip) return false;
  // No trimming: callers pass an already-split, already-trimmed token, and
  // parseIpv4 is strict, so both paths accept exactly the same text.
  const address = parseIpv4(ip);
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

// Everything that can hide or forge text in a log line from an untrusted
// header: all control (Cc), format (Cf: soft hyphen, zero-width, bidi, the
// invisible operators, the BOM and the U+E0000 tag block), line/paragraph
// separator, private-use, surrogate and unassigned code points, the double
// quote (the denied-IP log wraps the value in quotes, so a forged header must
// not be able to close them and imitate log fields), plus the
// invisible fillers, combining grapheme joiner and variation selectors.
const UNSAFE_LOG_CHAR =
  /["\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cs}\p{Cn}\u034f\u115f\u1160\u180b-\u180d\u3164\ufe00-\ufe0f\uffa0]/u;

/** Bounded, control-free rendering of an untrusted value for logs. */
export function safeLogValue(value: string, max = 64): string {
  // Count code points, not UTF-16 units: an astral character is one unit of
  // `max`, so a long value is never cut mid-pair or shorter than `max`.
  const points = Array.from(value);
  let clean = "";
  for (const ch of points.slice(0, max)) {
    clean += UNSAFE_LOG_CHAR.test(ch) ? "?" : ch;
  }
  return points.length > max ? `${clean}...` : clean;
}

/**
 * Bounded rendering of the END of an untrusted value: the trusted hops are the
 * rightmost entries, so a long chain must be truncated from the left.
 */
export function safeLogTail(value: string, max = 64): string {
  const points = Array.from(value);
  if (points.length <= max) return safeLogValue(value, max);
  return `...${safeLogValue(points.slice(-max).join(""), max)}`;
}

export type SourceIpDecision =
  | { readonly kind: "allowed"; readonly ip: string }
  | {
    readonly kind: "denied";
    readonly ip: string;
    /** The entry that was evaluated (untrusted text), "" when none. */
    readonly evaluated: string;
    /** Number of entries in the forwarded chain. */
    readonly entries: number;
  }
  | {
    readonly kind: "misconfigured";
    readonly reason: string;
    /** The environment setting that is unusable. */
    readonly setting: string;
  };

/** Environment name of the allowlist setting. */
export const ALLOWLIST_SETTING = "MPESA_CALLBACK_ALLOWED_CIDRS";

/** The chain entries (trimmed) and the one selected at `hops`, if any. */
function chainParts(
  headers: Headers,
  hops: number,
): { entries: number; evaluated: string } {
  const raw = headers.get(CLIENT_IP_HEADER);
  if (!raw) return { entries: 0, evaluated: "" };
  const chain = raw.split(",").map((token) => token.trim());
  return { entries: chain.length, evaluated: chain.at(-hops) ?? "" };
}

/** Single decision point used by the handler: config first, then the IP. */
export function decideSourceIp(
  headers: Headers,
  rawConfig: string | undefined | null,
  rawHops?: string | undefined | null,
): SourceIpDecision {
  const config = parseAllowlistConfig(rawConfig);
  if (!config.ok) {
    return {
      kind: "misconfigured",
      reason: config.reason,
      setting: ALLOWLIST_SETTING,
    };
  }
  const hops = parseTrustedHops(rawHops);
  if (hops === null) {
    return {
      kind: "misconfigured",
      reason: "invalid trusted hop count",
      setting: TRUSTED_HOPS_ENV,
    };
  }
  const ip = trustedClientIp(headers, hops);
  if (isIpAllowed(config, ip)) return { kind: "allowed", ip };
  return { kind: "denied", ip, ...chainParts(headers, hops) };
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

/**
 * Startup report (REPORT-ONLY by design): the log line for an unusable
 * allowlist/hop configuration, or null when both are valid. The function keeps
 * serving after reporting because a boot crash cannot answer Safaricom and
 * would hide the cause; the per-request gate answers 503 instead (INV-SEC-036).
 */
export function startupReport(
  rawConfig: string | undefined | null,
  rawHops?: string | undefined | null,
): string | null {
  const startup = validateStartupConfig(rawConfig, rawHops);
  if (startup.ok) return null;
  // Name the setting that is actually wrong: the allowlist parser reports
  // first, so only a valid allowlist can reach the hop-count failure.
  const setting = parseAllowlistConfig(rawConfig).ok
    ? TRUSTED_HOPS_ENV
    : ALLOWLIST_SETTING;
  return `[M-Pesa Webhook] ${setting} invalid at startup: ${startup.reason} — all requests will be rejected with 503`;
}
