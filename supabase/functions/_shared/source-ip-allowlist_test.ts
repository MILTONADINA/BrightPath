import { handleMpesaWebhook } from "../mpesa-webhook/index.ts";
import {
  CLIENT_IP_HEADER,
  decideSourceIp,
  isIpAllowed,
  parseAllowlistConfig,
  parseTrustedHops,
  prefixMask,
  safeLogTail,
  safeLogValue,
  startupReport,
  trustedClientIp,
  validateStartupConfig,
} from "./source-ip-allowlist.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const CONFIG = "196.201.214.200, 196.201.212.0/24";
const hdr = (init: Record<string, string>) => new Headers(init);
const xff = (value: string) => hdr({ [CLIENT_IP_HEADER]: value });

Deno.test("allowed IP: exact entry and CIDR member pass", () => {
  const exact = decideSourceIp(xff("196.201.214.200"), CONFIG);
  assert(exact.kind === "allowed", "exact IP must be allowed");
  const cidr = decideSourceIp(xff("196.201.212.129"), CONFIG);
  assert(cidr.kind === "allowed", "CIDR member must be allowed");
  const single = decideSourceIp(xff("  196.201.212.1  "), CONFIG);
  assert(single.kind === "allowed", "single-entry XFF is the client");
});

Deno.test("disallowed IP: outside range, absent header, non-IPv4", () => {
  for (const ip of ["196.201.214.201", "10.0.0.1", "::1", "garbage", ""]) {
    const d = decideSourceIp(xff(ip), CONFIG);
    assert(d.kind === "denied", `${ip || "(empty)"} must be denied`);
  }
  assert(decideSourceIp(hdr({}), CONFIG).kind === "denied", "absent denied");
  assert(
    decideSourceIp(hdr({ "cf-connecting-ip": "196.201.214.200" }), CONFIG)
      .kind === "denied",
    "cf-connecting-ip is not consulted",
  );
});

Deno.test("malformed config fails closed for every request", () => {
  const bad = [
    undefined,
    null,
    "",
    "   ,  ",
    "not-an-ip",
    "196.201.214.200/33",
    "196.201.214.200/24", // host bits set
    "196.201.214.256",
    "196.201.214.200, bogus", // one bad entry poisons the list
    "2001:db8::/32",
    "0.0.0.0/",
    "196.201.214.07", // leading-zero octet
    "196.201.214",
  ];
  for (const raw of bad) {
    assert(!parseAllowlistConfig(raw).ok, `config ${String(raw)} must fail`);
    const d = decideSourceIp(xff("196.201.214.200"), raw);
    assert(d.kind === "misconfigured", `${String(raw)} must be misconfigured`);
  }
  assert(
    !isIpAllowed({ ok: false, reason: "x" }, "196.201.214.200"),
    "failed config allows nothing",
  );
});

Deno.test("allow-all prefixes are refused explicitly at startup and per request", () => {
  for (
    const raw of [
      "0.0.0.0/0",
      "::/0",
      "0::/0",
      "196.201.214.200/0",
      "196.201.214.200/00",
      "196.201.212.0/24, 0.0.0.0/0", // one allow-all entry poisons the list
      "::/0, 196.201.212.0/24",
    ]
  ) {
    const parsed = parseAllowlistConfig(raw);
    assert(!parsed.ok, `${raw} must be refused`);
    assert(
      !parsed.ok && parsed.reason.startsWith("allow-all prefix refused"),
      `${raw} must be refused as allow-all, got ${JSON.stringify(parsed)}`,
    );
    assert(!validateStartupConfig(raw).ok, `${raw} must fail startup`);
  }
});

Deno.test("startup validation: both settings, fail closed", () => {
  assert(validateStartupConfig(CONFIG).ok, "valid config passes");
  assert(validateStartupConfig(CONFIG, "2").ok, "valid hops pass");
  for (const raw of [undefined, "", "bogus"]) {
    assert(!validateStartupConfig(raw).ok, `${String(raw)} must fail`);
  }
  for (const hops of ["0", "9", "-1", "1.5", "abc", "01"]) {
    const r = validateStartupConfig(CONFIG, hops);
    assert(!r.ok, `hops ${hops} must fail`);
    const d = decideSourceIp(xff("196.201.214.200"), CONFIG, hops);
    assert(d.kind === "misconfigured", `hops ${hops} must be misconfigured`);
  }
  assert(
    parseTrustedHops(undefined) === 1 && parseTrustedHops("") === 1,
    "default 1",
  );
});

Deno.test("XFF parsing: rightmost trusted hop, left entries are client-supplied", () => {
  // Attacker sends a forged allowed address; the proxy appends the real peer.
  const spoof = decideSourceIp(
    xff("196.201.214.200, 203.0.113.9"),
    CONFIG,
  );
  assert(spoof.kind === "denied", "forged leading token must not grant access");
  assert(
    trustedClientIp(xff("196.201.214.200, 203.0.113.9")) === "203.0.113.9",
    "default hop selects the rightmost entry",
  );
  // Genuine Safaricom peer appended by the proxy, junk before it.
  const real = decideSourceIp(xff("203.0.113.9, 196.201.214.200"), CONFIG);
  assert(real.kind === "allowed", "rightmost allowed entry is the client");
  // Two trusted hops: client is second from the right.
  assert(
    trustedClientIp(xff("1.1.1.1, 196.201.214.200, 10.0.0.2"), 2) ===
      "196.201.214.200",
    "hops=2 selects second from right",
  );
  assert(
    decideSourceIp(xff("196.201.214.200"), CONFIG, "2").kind === "denied",
    "chain shorter than the trusted hops is denied",
  );
  // Malformed chains deny.
  for (
    const chain of [
      "196.201.214.200,",
      ",196.201.214.200",
      "a, b",
      "1.1.1.1,, 196.201.214.200",
    ]
  ) {
    assert(
      decideSourceIp(xff(chain), CONFIG).kind === "denied",
      `malformed chain ${chain} must be denied`,
    );
  }
  // Multiple header lines are joined by the Headers API and obey the same rule.
  const multi = new Headers();
  multi.append(CLIENT_IP_HEADER, "196.201.214.200");
  multi.append(CLIENT_IP_HEADER, "203.0.113.9");
  assert(
    decideSourceIp(multi, CONFIG).kind === "denied",
    "joined lines obey rule",
  );
});

Deno.test("log values are bounded and control-free", () => {
  const long = "1".repeat(500) + "\r\nforged";
  const out = safeLogValue(long);
  assert(out.length <= 70, "bounded");
  assert(!/[\r\n]/.test(safeLogValue("a\r\nb")), "no control characters");
});

Deno.test("library edge cases: leading zeros, whitespace, mapped IPv6, /0", () => {
  const cfg = parseAllowlistConfig(CONFIG);
  assert(cfg.ok, "base config parses");
  for (
    const ip of [
      "196.201.214.0200", // leading zero (octal-ambiguous)
      "196.201.214.200 x", // trailing junk after whitespace
      "196.201 .214.200",
      "::ffff:196.201.214.200", // IPv4-mapped IPv6
      "196.201.214.200/32",
    ]
  ) {
    assert(!isIpAllowed(cfg, ip), `${ip} must be denied`);
  }
  // Round 16: isIpAllowed is as strict as parseIpv4; it no longer trims, so
  // surrounding whitespace is denied (callers pass already-trimmed tokens).
  assert(!isIpAllowed(cfg, " 196.201.214.200 "), "surrounding space denied");
  assert(isIpAllowed(cfg, "196.201.214.200"), "the bare address is allowed");
  const edge = parseAllowlistConfig("196.201.0.0/16, 196.202.1.1/32");
  assert(edge.ok && isIpAllowed(edge, "196.201.255.255"), "/16 upper bound");
  assert(edge.ok && !isIpAllowed(edge, "196.202.0.0"), "/16 excludes next net");
});

Deno.test("handler: a whitespace-padded secret is trimmed once, like the backend (round 20)", async () => {
  const hdr = { [CLIENT_IP_HEADER]: "196.201.214.200" };
  const core = "c".repeat(32);
  // The backend builds the callback URL from the TRIMMED secret, so a padded
  // env value must still match that URL...
  const accepted = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${core}`, {
      method: "GET",
      headers: hdr,
    }),
    env({
      MPESA_WEBHOOK_SECRET: `  ${core}\n`,
      MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG,
    }),
  );
  assert(
    accepted.status === 405,
    `padded 32-char secret passes the gate, got ${accepted.status}`,
  );
  // ...and padding must never help a short secret clear the floor.
  const short = "d".repeat(31);
  const refused = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${short}`, {
      method: "GET",
      headers: hdr,
    }),
    env({
      MPESA_WEBHOOK_SECRET: `  ${short}  `,
      MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG,
    }),
  );
  assert(
    refused.status === 503,
    `padded 31-char secret must 503, got ${refused.status}`,
  );
});

function env(vars: Record<string, string>) {
  return (name: string) => vars[name];
}
const SECRET = "s3cret-value-0123456789-abcdefghij";
const CALLBACK_URL = `https://x.test/mpesa-webhook?s=${SECRET}`;
function call(
  headers: Record<string, string>,
  vars: Record<string, string>,
  method = "GET",
) {
  return handleMpesaWebhook(
    new Request(CALLBACK_URL, { method, headers }),
    env(vars),
  );
}

Deno.test("handler: unset/invalid allowlist => 503 with distinct code", async () => {
  const goodHdr = { [CLIENT_IP_HEADER]: "196.201.214.200" };
  for (const bad of [undefined, "", "bogus", "0.0.0.0/0", "::/0"]) {
    const vars: Record<string, string> = { MPESA_WEBHOOK_SECRET: SECRET };
    if (bad !== undefined) vars.MPESA_CALLBACK_ALLOWED_CIDRS = bad;
    const res = await call(goodHdr, vars);
    assert(res.status === 503, `${String(bad)} must 503, got ${res.status}`);
    const body = await res.json();
    assert(body.code === "MPESA_ALLOWLIST_NOT_CONFIGURED", "distinct code");
  }
  const badHops = await call(
    { [CLIENT_IP_HEADER]: "196.201.214.200" },
    {
      MPESA_WEBHOOK_SECRET: SECRET,
      MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG,
      MPESA_CALLBACK_TRUSTED_HOPS: "0",
    },
  );
  assert(badHops.status === 503, "bad hop count must 503");
});

Deno.test("handler: denied IP => 403, spoofed XFF chain => 403, allowed passes gate", async () => {
  const vars = {
    MPESA_WEBHOOK_SECRET: SECRET,
    MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG,
  };
  const denied = await call({ [CLIENT_IP_HEADER]: "203.0.113.9" }, vars);
  assert(denied.status === 403, `denied must 403, got ${denied.status}`);
  const spoof = await call({
    "X-Forwarded-For": "196.201.214.200, 203.0.113.9",
    "X-Real-IP": "196.201.214.200",
  }, vars);
  assert(spoof.status === 403, `spoofed chain must 403, got ${spoof.status}`);
  const none = await call({}, vars);
  assert(none.status === 403, "no header must 403");
  // Allowed IP passes the IP gate; GET then stops at 405 before any DB work.
  const ok = await call(
    { [CLIENT_IP_HEADER]: "203.0.113.9, 196.201.212.7" },
    vars,
  );
  assert(
    ok.status === 405,
    `allowed must reach method check, got ${ok.status}`,
  );
});

Deno.test("handler: path secret gate still precedes the IP gate", async () => {
  const res = await handleMpesaWebhook(
    new Request("https://x.test/mpesa-webhook?s=wrong", {
      headers: { [CLIENT_IP_HEADER]: "196.201.214.200" },
    }),
    env({ MPESA_WEBHOOK_SECRET: SECRET, MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG }),
  );
  assert(res.status === 403, "wrong secret => 403");
  const unset = await call({}, {});
  assert(unset.status === 503, "no secret => 503");
});

Deno.test("handler: the secret decision is made BEFORE the allowlist configuration is even read (round 23)", async () => {
  const MALFORMED = "not-a-cidr, 999.1.1.1/99";
  // Sanity: this configuration alone is a 503 once the secret is right, so a
  // 403 below can only come from the secret gate running first.
  assert(
    (await call({ [CLIENT_IP_HEADER]: "196.201.214.200" }, {
      MPESA_WEBHOOK_SECRET: SECRET,
      MPESA_CALLBACK_ALLOWED_CIDRS: MALFORMED,
    })).status === 503,
    "malformed allowlist config answers 503 after a correct secret",
  );
  const urls: Array<[string, string]> = [
    ["wrong secret", "https://x.test/mpesa-webhook?s=wrong-but-long-enough"],
    ["missing secret", "https://x.test/mpesa-webhook"],
    ["empty secret", "https://x.test/mpesa-webhook?s="],
  ];
  for (const [label, url] of urls) {
    const read: string[] = [];
    const vars: Record<string, string> = {
      MPESA_WEBHOOK_SECRET: SECRET,
      MPESA_CALLBACK_ALLOWED_CIDRS: MALFORMED,
      MPESA_CALLBACK_TRUSTED_HOPS: "99",
    };
    const res = await handleMpesaWebhook(
      new Request(url, {
        method: "POST",
        headers: { [CLIENT_IP_HEADER]: "196.201.214.200" },
      }),
      (name) => {
        read.push(name);
        return vars[name];
      },
    );
    assert(res.status === 403, `${label} must be 403, got ${res.status}`);
    assert(
      !read.includes("MPESA_CALLBACK_ALLOWED_CIDRS") &&
        !read.includes("MPESA_CALLBACK_TRUSTED_HOPS"),
      `${label}: allowlist configuration was read (${read.join(",")})`,
    );
  }
});

Deno.test("mpesa-webhook source: no hard-coded IPs, no fail-open, allowlist labelled non-authentication", async () => {
  const source = await Deno.readTextFile(
    new URL("../mpesa-webhook/index.ts", import.meta.url),
  );
  assert(!/SAFARICOM_IPS/.test(source), "no hard-coded IP set");
  assert(!/\?\?\s*["'`]0\.0\.0\.0/.test(source), "no fail-open fallback");
  assert(
    /NOT authentication/.test(source) && /DEFENCE IN DEPTH ONLY/.test(source),
    "handler must say the allowlist is not authentication",
  );
  assert(!/cf-connecting-ip/i.test(source), "cf-connecting-ip is not read");
});

Deno.test("allow-all in disguise: split or overlapping ranges covering IPv4 are refused", () => {
  for (
    const raw of [
      "0.0.0.0/1, 128.0.0.0/1",
      "0.0.0.0/2, 64.0.0.0/2, 128.0.0.0/1",
      "0.0.0.0/1, 128.0.0.0/2, 192.0.0.0/2",
      "0.0.0.0/8, 0.0.0.0/1, 128.0.0.0/1", // overlap does not hide it
    ]
  ) {
    const parsed = parseAllowlistConfig(raw);
    assert(!parsed.ok, `${raw} must be refused`);
    assert(
      !parsed.ok && parsed.reason.startsWith("allow-all"),
      `${raw} refused as allow-all, got ${JSON.stringify(parsed)}`,
    );
    assert(!validateStartupConfig(raw).ok, `${raw} must fail startup`);
    assert(
      decideSourceIp(xff("196.201.214.200"), raw).kind === "misconfigured",
      `${raw} must be misconfigured per request`,
    );
  }
  // A near-total union is no longer a valid allowlist either: the breadth
  // guard refuses it (see the breadth-guard test), so nothing broad survives.
  assert(
    !parseAllowlistConfig("0.0.0.0/1, 128.0.0.0/2, 192.0.0.0/3").ok,
    "near-total coverage is refused",
  );
});

Deno.test("non-canonical prefix lengths are malformed like non-canonical octets", () => {
  for (
    const raw of [
      "196.0.0.0/08",
      "196.201.0.0/016",
      "196.201.212.0/024",
      "196.201.0.0/+16",
    ]
  ) {
    const parsed = parseAllowlistConfig(raw);
    assert(
      !parsed.ok && parsed.reason.startsWith("invalid CIDR entry"),
      `${raw} must fail as malformed, got ${JSON.stringify(parsed)}`,
    );
  }
  assert(
    parseAllowlistConfig("196.201.0.0/16, 196.202.1.1/32").ok,
    "canonical ok",
  );
});

Deno.test("a selected non-IPv4 XFF entry denies, however the chain is shaped", () => {
  for (
    const chain of [
      "196.201.214.200, ::1",
      "196.201.214.200, 2001:db8::1",
      "196.201.214.200, ::ffff:196.201.214.200",
      "196.201.214.200, unknown",
    ]
  ) {
    assert(
      decideSourceIp(xff(chain), CONFIG).kind === "denied",
      `${chain} must be denied`,
    );
  }
});

Deno.test("an invalid hop count is a misconfiguration, never a default", () => {
  for (const hops of ["0", "9", "-1", "1.5", "abc", "01", " x "]) {
    assert(parseTrustedHops(hops) === null, `${hops} unusable`);
    assert(
      decideSourceIp(xff("196.201.214.200"), CONFIG, hops).kind ===
        "misconfigured",
      `${hops} must be misconfigured`,
    );
  }
  assert(
    parseTrustedHops("8") === 8 && parseTrustedHops(" 2 ") === 2,
    "bounds",
  );
});

Deno.test("log values drop C1, line/paragraph separators, bidi and zero-width controls", () => {
  const hostile =
    "a\u0085b\u2028c\u2029d\u202ee\u2066f\u200bg\u200fh\ufeffi\u007fj";
  const out = safeLogValue(hostile);
  assert(
    out === "a?b?c?d?e?f?g?h?i?j",
    `unexpected rendering ${JSON.stringify(out)}`,
  );
  assert(
    safeLogValue("196.201.214.200, 10.0.0.1") === "196.201.214.200, 10.0.0.1",
    "plain text kept",
  );
  assert(safeLogValue("x".repeat(100)).endsWith("..."), "bounded");
});

Deno.test("startup report: silent when valid, names the reason when not (report-only)", () => {
  assert(startupReport(CONFIG) === null, "valid => no report");
  assert(startupReport(CONFIG, "2") === null, "valid hops => no report");
  for (
    const [raw, hops] of [[undefined, undefined], ["bogus", undefined], [
      "0.0.0.0/0",
      undefined,
    ], [CONFIG, "0"]] as const
  ) {
    const report = startupReport(raw, hops);
    assert(
      typeof report === "string" && report.includes("invalid at startup") &&
        report.includes("503"),
      `${String(raw)}/${String(hops)} must be reported`,
    );
  }
});

Deno.test("startup report names the setting that is actually invalid", () => {
  const hops = startupReport(CONFIG, "0");
  assert(
    typeof hops === "string" && hops.includes("MPESA_CALLBACK_TRUSTED_HOPS") &&
      !hops.includes("MPESA_CALLBACK_ALLOWED_CIDRS"),
    `bad hop count must blame the hop setting: ${String(hops)}`,
  );
  for (
    const raw of [undefined, "", "bogus", "0.0.0.0/0", "0.0.0.0/1,128.0.0.0/1"]
  ) {
    const report = startupReport(raw, "0");
    assert(
      typeof report === "string" &&
        report.includes("MPESA_CALLBACK_ALLOWED_CIDRS") &&
        !report.includes("MPESA_CALLBACK_TRUSTED_HOPS invalid"),
      `bad allowlist ${String(raw)} must blame the allowlist: ${
        String(report)
      }`,
    );
  }
  const bad = startupReport("196.201.214.200, 1.2.3.4/24");
  assert(bad !== null && bad.includes("1.2.3.4/24"), "bad entry is named");
});

Deno.test("safeLogValue also hides the soft hyphen, Arabic letter mark and invisible operators", () => {
  for (const ch of ["\u00ad", "\u061c", "\u2060", "\u2061", "\u2064"]) {
    assert(
      safeLogValue(`a${ch}b`) === "a?b",
      `U+${ch.codePointAt(0)?.toString(16).padStart(4, "0")} is replaced`,
    );
  }
});

Deno.test("safeLogValue neutralises double quotes, so a forged header cannot close the quoted log field", () => {
  const forged = '1.2.3.4" status=200 actor="admin';
  assert(!safeLogValue(forged).includes('"'), "no quote survives in the value");
  assert(!safeLogTail(forged).includes('"'), "no quote survives in the tail");
  assert(
    safeLogValue(forged) === "1.2.3.4? status=200 actor=?admin",
    `unexpected rendering ${safeLogValue(forged)}`,
  );
});

Deno.test("operator-supplied config entries are rendered through safeLogValue in refusal reasons", () => {
  for (const raw of ['1.2.3.4"x"/24', "bad\u202eentry"]) {
    const parsed = parseAllowlistConfig(raw);
    assert(!parsed.ok, "malformed entry is refused");
    if (parsed.ok) continue;
    assert(!parsed.reason.includes('"'), "no quote in the reason");
    assert(!/[\u202e]/.test(parsed.reason), "no bidi control in the reason");
  }
});

Deno.test("safeLogValue and safeLogTail count code points, so astral text is not cut short", () => {
  const astral = "\u{1F600}".repeat(64);
  assert(safeLogValue(astral) === astral, "64 code points fit exactly");
  assert(safeLogTail(`x${astral}`) === `...${astral}`, "tail keeps the end");
  assert(safeLogValue(`${astral}z`) === `${astral}...`, "bounded by points");
});

Deno.test("handler: MPESA_WEBHOOK_SECRET shorter than 32 characters => 503 before any processing (R-M1)", async () => {
  const hdr = { [CLIENT_IP_HEADER]: "196.201.214.200" };
  const short = "a".repeat(31);
  assert(short.length === 31, "fixture is 31 characters");
  const refused = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${short}`, {
      method: "GET",
      headers: hdr,
    }),
    env({ MPESA_WEBHOOK_SECRET: short, MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG }),
  );
  assert(refused.status === 503, `31 chars must 503, got ${refused.status}`);
  assert(
    (await refused.json()).error === "Webhook secret not configured",
    "secret-floor refusal body",
  );
  const exact = "b".repeat(32);
  const accepted = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${exact}`, {
      method: "GET",
      headers: hdr,
    }),
    env({ MPESA_WEBHOOK_SECRET: exact, MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG }),
  );
  assert(
    accepted.status === 405,
    `32 chars passes the secret gate, got ${accepted.status}`,
  );
});

Deno.test("documentation ranges (RFC 5737 TEST-NET-1/2/3) are refused as non-public", () => {
  for (
    const entry of [
      "192.0.2.0/24",
      "198.51.100.0/24",
      "203.0.113.0/24",
      "203.0.113.9",
    ]
  ) {
    const parsed = parseAllowlistConfig(entry);
    assert(!parsed.ok, `${entry} must be refused`);
  }
  assert(parseAllowlistConfig("196.201.214.200").ok, "public address stays ok");
});

Deno.test("prefixMask(0) is the empty mask, not the /32 mask a raw shift gives", () => {
  assert(prefixMask(0) === 0, "/0 mask is 0");
  assert(prefixMask(32) === 0xffffffff, "/32 mask");
  assert(prefixMask(16) === 0xffff0000, "/16 mask");
  assert(prefixMask(1) === 0x80000000, "/1 mask");
});

Deno.test("round 16: the 6to4 relay range 192.88.99.0/24 is refused as non-public", () => {
  for (const entry of ["192.88.99.0/24", "192.88.99.1", "192.88.0.0/16"]) {
    assert(!parseAllowlistConfig(entry).ok, `${entry} must be refused`);
  }
});

Deno.test("round 16: the union cap is two /16s, not a million addresses", () => {
  assert(
    parseAllowlistConfig("196.201.0.0/16, 196.202.0.0/16").ok,
    "two /16s (an old-plus-new rotation) are accepted",
  );
  const three = parseAllowlistConfig(
    "196.201.0.0/16, 196.202.0.0/16, 196.203.0.0/16",
  );
  assert(
    !three.ok && three.reason.includes("exceed"),
    "three /16s are refused",
  );
  assert(
    !parseAllowlistConfig(
      "196.201.0.0/16,196.202.0.0/16,196.203.0.0/16,196.204.0.0/16,196.205.0.0/16,196.206.0.0/16,196.207.0.0/16,196.208.0.0/16",
    ).ok,
    "eight /16s (524k addresses) are refused",
  );
});

Deno.test("round 16: every spelling of a zero prefix is allow-all, IPv6 included", () => {
  for (
    const entry of [
      "0.0.0.0/0",
      "0.0.0.0/00",
      "196.201.214.0/0",
      "::/0",
      "::/000",
      "2001:db8::/0",
    ]
  ) {
    const parsed = parseAllowlistConfig(entry);
    assert(
      !parsed.ok && parsed.reason.startsWith("allow-all prefix refused"),
      `${entry} must be refused as allow-all`,
    );
  }
  // A prefix that merely contains a zero digit is not allow-all.
  const ten = parseAllowlistConfig("196.201.0.0/10");
  assert(
    !ten.ok && !ten.reason.startsWith("allow-all"),
    "/10 is too broad but is not reported as allow-all",
  );
});
