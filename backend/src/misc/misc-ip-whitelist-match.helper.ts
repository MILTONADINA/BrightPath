/**
 * IP allowlist matching for `ip_whitelist.ip_address`.
 *
 * `CreateIpWhitelistDto.ip_address` is documented as "IP address **or CIDR** to
 * allowlist", but the allowlist was evaluated with SQL string equality
 * (`ip_address: ip`). String equality cannot express range containment, so
 * every CIDR rule an operator saved was dead on arrival: `10.0.0.0/24` never
 * equals `10.0.0.7`, and the API answered `isWhitelisted: false` for an address
 * the operator had explicitly allowlisted. Ranges have to be compared
 * numerically, which is what this module does.
 *
 * Equality is also not the same relation as "is the same host": `2001:DB8::1`,
 * `2001:db8:0:0:0:0:0:1` and the IPv4-mapped form Node reports behind a proxy
 * (`::ffff:203.0.113.5`) all denote one address. Everything is therefore parsed
 * to a number and re-rendered in one canonical text form before comparison, and
 * `create()` stores that canonical form.
 *
 * Scope note: this module makes the STORED allowlist evaluate correctly. It
 * does not make it gate incoming requests — no guard or middleware consults
 * `ip_whitelist` today, which is why `security-enforcement.ts` reports
 * `ip_whitelist: false` backend-wide and `IP_WHITELIST_ENFORCEMENT` below says
 * so on every answer this service returns.
 */

export type IpFamily = 4 | 6;

const WIDTH: Record<IpFamily, number> = { 4: 32, 6: 128 };

/** A parsed allowlist entry: a single host is just a rule with a full prefix. */
export interface ParsedIpRule {
  family: IpFamily;
  /** The address exactly as written, as a number. */
  value: bigint;
  /** Prefix length in bits (32/128 when the entry is a single host). */
  prefix: number;
  /** `value` with the host bits cleared. */
  network: bigint;
  /** Canonical text form — what gets persisted and compared. */
  text: string;
}

/**
 * What the backend ACTUALLY does with a tenant IP allowlist. Same
 * "state enforcement explicitly rather than letting a UI infer it from the
 * value having saved" precedent as `security-enforcement.ts`
 * (SecurityEnforcementView) and `API_KEY_ENFORCEMENT`.
 */
export const IP_WHITELIST_ENFORCEMENT = {
  /**
   * No authentication or authorization guard consults `ip_whitelist`, so a
   * request from an address that is NOT on the list is admitted normally.
   * Entries are stored, evaluated on demand by POST /security/ip-whitelist/check,
   * and reported — they do not restrict access.
   */
  enforced_on_requests: false,
  notes: [
    'IP allow-listing is stored and can be evaluated on demand, but no request ' +
      'guard consults it yet, so an address that is not on the list is still ' +
      'admitted. This answer is advisory, not an access decision.',
  ],
} as const;

function parseIpv4(text: string): bigint | null {
  const parts = text.split('.');
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    // Reject leading zeros: "010" is octal in some resolvers and decimal in
    // others, so an allowlist rule containing one is ambiguous, not valid.
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << 8n) | BigInt(octet);
  }
  return value;
}

function formatIpv4(value: bigint): string {
  return [24n, 16n, 8n, 0n].map((s) => Number((value >> s) & 255n)).join('.');
}

/** Rewrite a trailing dotted-quad (`::ffff:1.2.3.4`) into two hex groups. */
function expandEmbeddedIpv4(text: string): string | null {
  if (!text.includes('.')) return text;
  const idx = text.lastIndexOf(':');
  if (idx < 0) return null;
  const head = text.slice(0, idx + 1);
  if (head.includes('.')) return null;
  const quad = parseIpv4(text.slice(idx + 1));
  if (quad === null) return null;
  return `${head}${(quad >> 16n).toString(16)}:${(quad & 0xffffn).toString(16)}`;
}

function parseIpv6(raw: string): bigint | null {
  const text = expandEmbeddedIpv4(raw);
  if (text === null || !text.includes(':')) return null;
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const toGroups = (s: string) => (s === '' ? [] : s.split(':'));
  const left = toGroups(halves[0]);
  const right = halves.length === 2 ? toGroups(halves[1]) : [];
  if (halves.length === 1) {
    if (left.length !== 8) return null;
  } else if (left.length + right.length > 7) {
    // '::' has to stand for at least one omitted group.
    return null;
  }
  const groups = [
    ...left,
    ...Array<string>(8 - left.length - right.length).fill('0'),
    ...right,
  ];
  let value = 0n;
  for (const group of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return null;
    value = (value << 16n) | BigInt(parseInt(group, 16));
  }
  return value;
}

function formatIpv6(value: bigint): string {
  const groups: number[] = [];
  for (let i = 7; i >= 0; i--) {
    groups.push(Number((value >> BigInt(i * 16)) & 0xffffn));
  }
  let bestStart = -1;
  let bestLen = 0;
  let runStart = -1;
  let runLen = 0;
  groups.forEach((group, i) => {
    if (group !== 0) {
      runStart = -1;
      runLen = 0;
      return;
    }
    if (runStart < 0) runStart = i;
    runLen += 1;
    if (runLen > bestLen) {
      bestLen = runLen;
      bestStart = runStart;
    }
  });
  const hex = groups.map((g) => g.toString(16));
  if (bestLen < 2) return hex.join(':');
  return `${hex.slice(0, bestStart).join(':')}::${hex
    .slice(bestStart + bestLen)
    .join(':')}`;
}

function formatAddress(family: IpFamily, value: bigint): string {
  return family === 4 ? formatIpv4(value) : formatIpv6(value);
}

/**
 * Parse an allowlist entry or a queried address. Returns null for anything that
 * cannot be evaluated — a caller must FAIL CLOSED on null rather than store or
 * compare a rule whose meaning is unknown.
 */
export function parseIpRule(raw: unknown): ParsedIpRule | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  // The column is varchar(64) per CreateIpWhitelistDto's @MaxLength(64).
  if (text.length === 0 || text.length > 64) return null;
  const slash = text.indexOf('/');
  const addressText = slash === -1 ? text : text.slice(0, slash);
  const prefixText = slash === -1 ? null : text.slice(slash + 1);

  let family: IpFamily = addressText.includes(':') ? 6 : 4;
  const parsed = family === 4 ? parseIpv4(addressText) : parseIpv6(addressText);
  if (parsed === null) return null;
  let value = parsed;

  let prefix = WIDTH[family];
  if (prefixText !== null) {
    if (!/^\d{1,3}$/.test(prefixText)) return null;
    prefix = Number(prefixText);
    if (prefix > WIDTH[family]) return null;
  }

  // An IPv4-mapped v6 rule denotes IPv4 space once the mapping prefix is fully
  // covered, so ::ffff:203.0.113.0/120 is exactly 203.0.113.0/24. Below /96 the
  // rule genuinely spans v6 space and is left alone.
  if (family === 6 && value >> 32n === 0xffffn && prefix >= 96) {
    family = 4;
    value &= 0xffffffffn;
    prefix -= 96;
  }

  const width = WIDTH[family];
  const hostBits = BigInt(width - prefix);
  const network = prefix === 0 ? 0n : (value >> hostBits) << hostBits;
  const address = formatAddress(family, network);
  return {
    family,
    value,
    prefix,
    network,
    text:
      prefix === width ? formatAddress(family, value) : `${address}/${prefix}`,
  };
}

/** Canonical persisted text for an entry, or null when it cannot be parsed. */
export function canonicalIpText(raw: unknown): string | null {
  return parseIpRule(raw)?.text ?? null;
}

/** True when `entry` names a range rather than a single host. */
export function isRangeRule(entry: string): boolean {
  return entry.includes('/');
}

/**
 * Does `ip` fall inside allowlist entry `entry`? Unparseable input on either
 * side is NOT a match (fail closed), and `ip` must be a single host — a caller
 * cannot widen the question by asking about a whole range.
 */
export function ipMatchesAllowlistEntry(ip: unknown, entry: unknown): boolean {
  const address = parseIpRule(ip);
  const rule = parseIpRule(entry);
  if (!address || !rule) return false;
  if (address.prefix !== WIDTH[address.family]) return false;
  if (address.family !== rule.family) return false;
  const shift = BigInt(WIDTH[rule.family] - rule.prefix);
  return address.value >> shift === rule.network >> shift;
}

/** One page of stored range rules, as read from `ip_whitelist`. */
export interface RangeRuleRow {
  id: string;
  ip_address: string;
}

export const RANGE_SCAN_BATCH = 200;

/**
 * Scan every stored CIDR rule for a match.
 *
 * Paged by cursor and exhausted rather than capped: a capped scan would report
 * "not allowlisted" purely because the matching rule sat past the cap, which is
 * the same class of lie as presenting a truncated read as a complete dataset.
 * Short-circuits on the first match, so the common case reads one page.
 */
export async function anyRangeRuleMatches(
  ip: string,
  fetchPage: (
    cursorId: string | undefined,
    take: number,
  ) => Promise<RangeRuleRow[] | undefined | null>,
): Promise<boolean> {
  if (!canonicalIpText(ip)) return false;
  let cursorId: string | undefined;
  let more = true;
  while (more) {
    const page = (await fetchPage(cursorId, RANGE_SCAN_BATCH)) ?? [];
    for (const row of page) {
      if (ipMatchesAllowlistEntry(ip, row.ip_address)) return true;
    }
    more = page.length === RANGE_SCAN_BATCH;
    if (more) cursorId = page[page.length - 1].id;
  }
  return false;
}
