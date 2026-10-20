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

Deno.test("mpesa-webhook is wired to the config-driven decision only", async () => {
  const source = await Deno.readTextFile(
    new URL("../mpesa-webhook/index.ts", import.meta.url),
  );
  assert(source.includes("decideSourceIp(req.headers"), "handler must decide");
  assert(source.includes("parseAllowlistConfig("), "startup must validate");
  assert(!/SAFARICOM_IPS/.test(source), "no hard-coded IP set");
  assert(!/headers\.get\(\s*"x-(forwarded-for|real-ip)"/.test(source),
    "handler must not read client-suppliable IP headers");
});
