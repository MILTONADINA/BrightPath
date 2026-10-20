import { handleMpesaWebhook } from "../mpesa-webhook/index.ts";
import {
  decideSourceIp,
  isIpAllowed,
  parseAllowlistConfig,
  TRUSTED_CLIENT_IP_HEADER,
} from "./source-ip-allowlist.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const CONFIG = "196.201.214.200, 196.201.212.0/24";
const hdr = (init: Record<string, string>) => new Headers(init);

Deno.test("allowed IP: exact entry and CIDR member pass", () => {
  const exact = decideSourceIp(
    hdr({ [TRUSTED_CLIENT_IP_HEADER]: "196.201.214.200" }),
    CONFIG,
  );
  assert(exact.kind === "allowed", "exact IP must be allowed");
  const cidr = decideSourceIp(
    hdr({ [TRUSTED_CLIENT_IP_HEADER]: "196.201.212.129" }),
    CONFIG,
  );
  assert(cidr.kind === "allowed", "CIDR member must be allowed");
});

Deno.test("disallowed IP: outside range, absent header, non-IPv4", () => {
  for (const ip of ["196.201.214.201", "10.0.0.1", "::1", "garbage", ""]) {
    const d = decideSourceIp(hdr({ [TRUSTED_CLIENT_IP_HEADER]: ip }), CONFIG);
    assert(d.kind === "denied", `${ip || "(empty)"} must be denied`);
  }
  assert(decideSourceIp(hdr({}), CONFIG).kind === "denied", "absent denied");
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
    "0.0.0.0/0", // matches everything == no check; refused
    "196.201.214.200/0",
    "196.201.214.07", // leading-zero octet
    "196.201.214",
  ];
  for (const raw of bad) {
    assert(!parseAllowlistConfig(raw).ok, `config ${String(raw)} must fail`);
    const d = decideSourceIp(
      hdr({ [TRUSTED_CLIENT_IP_HEADER]: "196.201.214.200" }),
      raw,
    );
    assert(d.kind === "misconfigured", `${String(raw)} must be misconfigured`);
  }
  assert(
    !isIpAllowed({ ok: false, reason: "x" }, "196.201.214.200"),
    "failed config allows nothing",
  );
});

Deno.test("spoofed X-Forwarded-For chain / X-Real-IP never grant access", () => {
  const spoof = decideSourceIp(
    hdr({
      "x-forwarded-for": "196.201.214.200, 203.0.113.9",
      "x-real-ip": "196.201.214.200",
      [TRUSTED_CLIENT_IP_HEADER]: "203.0.113.9",
    }),
    CONFIG,
  );
  assert(spoof.kind === "denied", "spoofed XFF must not be trusted");
  const onlySpoof = decideSourceIp(
    hdr({ "x-forwarded-for": "196.201.214.200", "x-real-ip": "196.201.214.200" }),
    CONFIG,
  );
  assert(onlySpoof.kind === "denied", "XFF without platform header denied");
  const last = decideSourceIp(
    hdr({
      "x-forwarded-for": "203.0.113.9, 196.201.214.200",
      [TRUSTED_CLIENT_IP_HEADER]: "203.0.113.9",
    }),
    CONFIG,
  );
  assert(last.kind === "denied", "allowed IP at XFF tail must not grant");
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
  assert(isIpAllowed(cfg, " 196.201.214.200 "), "surrounding space trimmed");
  const edge = parseAllowlistConfig("10.0.0.0/8, 192.168.1.1/32");
  assert(edge.ok && isIpAllowed(edge, "10.255.255.255"), "/8 upper bound");
  assert(edge.ok && !isIpAllowed(edge, "11.0.0.0"), "/8 excludes next net");
});

function env(vars: Record<string, string>) {
  return (name: string) => vars[name];
}
const SECRET = "s3cret-value";
const CALLBACK_URL = `https://x.test/mpesa-webhook?s=${SECRET}`;
function call(headers: Record<string, string>, vars: Record<string, string>, method = "GET") {
  return handleMpesaWebhook(
    new Request(CALLBACK_URL, { method, headers }),
    env(vars),
  );
}

Deno.test("handler: unset/invalid allowlist => 503 with distinct code", async () => {
  const goodHdr = { [TRUSTED_CLIENT_IP_HEADER]: "196.201.214.200" };
  for (const bad of [undefined, "", "bogus", "0.0.0.0/0"]) {
    const vars: Record<string, string> = { MPESA_WEBHOOK_SECRET: SECRET };
    if (bad !== undefined) vars.MPESA_CALLBACK_ALLOWED_CIDRS = bad;
    const res = await call(goodHdr, vars);
    assert(res.status === 503, `${String(bad)} must 503, got ${res.status}`);
    const body = await res.json();
    assert(body.code === "MPESA_ALLOWLIST_NOT_CONFIGURED", "distinct code");
  }
});

Deno.test("handler: denied IP => 403, spoofed XFF => 403, allowed passes gate", async () => {
  const vars = { MPESA_WEBHOOK_SECRET: SECRET, MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG };
  const denied = await call({ [TRUSTED_CLIENT_IP_HEADER]: "203.0.113.9" }, vars);
  assert(denied.status === 403, `denied must 403, got ${denied.status}`);
  const spoof = await call({
    "X-Forwarded-For": "196.201.214.200, 203.0.113.9",
    "X-Real-IP": "196.201.214.200",
  }, vars);
  assert(spoof.status === 403, `XFF only must 403, got ${spoof.status}`);
  const none = await call({}, vars);
  assert(none.status === 403, "no header must 403");
  // Allowed IP passes the IP gate; GET then stops at 405 before any DB work.
  const ok = await call({ [TRUSTED_CLIENT_IP_HEADER]: "196.201.212.7" }, vars);
  assert(ok.status === 405, `allowed must reach method check, got ${ok.status}`);
});

Deno.test("handler: path secret gate still precedes the IP gate", async () => {
  const res = await handleMpesaWebhook(
    new Request("https://x.test/mpesa-webhook?s=wrong", {
      headers: { [TRUSTED_CLIENT_IP_HEADER]: "196.201.214.200" },
    }),
    env({ MPESA_WEBHOOK_SECRET: SECRET, MPESA_CALLBACK_ALLOWED_CIDRS: CONFIG }),
  );
  assert(res.status === 403, "wrong secret => 403");
  const unset = await call({}, {});
  assert(unset.status === 503, "no secret => 503");
});

Deno.test("mpesa-webhook never reads client-suppliable IP headers (any case/quote)", async () => {
  const source = await Deno.readTextFile(
    new URL("../mpesa-webhook/index.ts", import.meta.url),
  );
  assert(!/SAFARICOM_IPS/.test(source), "no hard-coded IP set");
  assert(
    !/x-(forwarded-for|real-ip)/i.test(
      source.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""),
    ),
    "code (outside comments) must not mention client-suppliable IP headers",
  );
  assert(!/\?\?\s*["'`]0\.0\.0\.0/.test(source), "no fail-open fallback");
});
