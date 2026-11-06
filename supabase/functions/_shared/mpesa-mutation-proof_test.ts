// In-process mutation oracles for INV-SEC-036. Each mutant copies the shared
// Edge modules and the handler into a temp dir, applies ONE textual defect,
// imports the mutated code, and runs a HAND-WRITTEN oracle that mirrors the
// security checks (the oracles are copies of the checks, not the real suites).
// The unmutated copy must pass every oracle and every mutant must FAIL at
// least one. That shows these oracles can fail; it does NOT show the real
// suites fail under mutation: scripts/mpesa-mutation-proof.py runs the real
// suites against each mutant for that.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

// One low-entropy fixture secret (>= MIN_WEBHOOK_SECRET_LENGTH) for both the env and the callback URL.
const WEBHOOK_SECRET = "w".repeat(32);
import {
  createFakeDb,
  createFakeSettlement,
  type Row,
  scriptedDaraja,
  secretComparisonProblems,
} from "../mpesa-webhook/test-support.ts";
import { createTokenCache, verifyMpesaCallback } from "./mpesa-stk-query.ts";

const FUNCTIONS = new URL("../", import.meta.url);

// Every file any mutant targets (see MUTANTS below), spelled literally.
const MUTABLE_SOURCES = [
  "_shared/source-ip-allowlist.ts",
  "_shared/mpesa-stk-query.ts",
  "_shared/mpesa-local-binding.ts",
  "mpesa-webhook/index.ts",
];

async function copyDir(from: URL, to: string): Promise<void> {
  await Deno.mkdir(to, { recursive: true });
  for await (const entry of Deno.readDir(from)) {
    const source = new URL(entry.name + (entry.isDirectory ? "/" : ""), from);
    const target = `${to}/${entry.name}`;
    if (entry.isDirectory) await copyDir(source, target);
    else await Deno.copyFile(source, target);
  }
}

interface Mutant {
  readonly id: string;
  readonly file: string; // relative to supabase/functions
  readonly from: string;
  readonly to: string;
}

type AllowlistModule = typeof import("./source-ip-allowlist.ts");
type QueryModule = typeof import("./mpesa-stk-query.ts");
type BindingModule = typeof import("./mpesa-local-binding.ts");
type HandlerModule = typeof import("../mpesa-webhook/index.ts");

async function load<T>(mutant: Mutant | null, file: string): Promise<T> {
  const dir = await Deno.makeTempDir({ prefix: "mpesa-mutant-" });
  try {
    return await loadFrom<T>(dir, mutant, file);
  } finally {
    // The module graph is fully loaded once the import resolves.
    await Deno.remove(dir, { recursive: true });
  }
}

async function loadFrom<T>(
  dir: string,
  mutant: Mutant | null,
  file: string,
): Promise<T> {
  await copyDir(new URL("_shared/", FUNCTIONS), `${dir}/_shared`);
  await copyDir(new URL("mpesa-webhook/", FUNCTIONS), `${dir}/mpesa-webhook`);
  if (mutant) {
    // Each mutated file is read from its literal original URL, then the
    // mutation is written into the temp copy only. The literal list lets the
    // behavioural-proof gate resolve every read to its real source file.
    let applied = 0;
    for (const file of MUTABLE_SOURCES) {
      if (file !== mutant.file) continue;
      const source = await Deno.readTextFile(new URL(file, FUNCTIONS));
      assertEquals(
        source.split(mutant.from).length - 1,
        1,
        `${mutant.id}: the mutated text must occur exactly once`,
      );
      await Deno.writeTextFile(
        `${dir}/${file}`,
        source.replace(mutant.from, mutant.to),
      );
      applied += 1;
    }
    assertEquals(applied, 1, `${mutant.id}: mutant file must be mutable`);
  }
  return await import(`file://${dir}/${file}`);
}

// --- oracles: return the names of the controls that no longer hold --------

// Oracle entries with this prefix are crashes (import, syntax or runtime
// errors in the mutated code), not failed security checks. They never count
// as "detected": a mutant that merely breaks the module is an invalid mutant.
const CRASHED = "CRASHED: ";
const verdicts = (failed: string[]) =>
  failed.filter((entry) => !entry.startsWith(CRASHED));

const CONFIG = "196.201.214.200, 196.201.212.0/24";
const xff = (value: string) => new Headers({ "x-forwarded-for": value });

function allowlistOracle(mod: AllowlistModule): string[] {
  const failed: string[] = [];
  const check = (name: string, ok: () => boolean) => {
    try {
      if (!ok()) failed.push(name);
    } catch {
      // A crash is not a verdict: it is reported as a broken mutant.
      failed.push(`${CRASHED}${name}`);
    }
  };
  check(
    "spoofed leading XFF token denied",
    () =>
      mod.decideSourceIp(xff("196.201.214.200, 203.0.113.9"), CONFIG).kind ===
        "denied",
  );
  check(
    "genuine rightmost peer allowed",
    () =>
      mod.decideSourceIp(xff("203.0.113.9, 196.201.214.200"), CONFIG).kind ===
        "allowed",
  );
  check(
    "IPv6 selected entry denied",
    () =>
      mod.decideSourceIp(xff("196.201.214.200, ::1"), CONFIG).kind === "denied",
  );
  check(
    "non-IPv4 selected entry yields no client address",
    () => mod.trustedClientIp(xff("196.201.214.200, ::1")) === "",
  );
  check("0.0.0.0/0 refused", () => !mod.parseAllowlistConfig("0.0.0.0/0").ok);
  // The breadth guard also refuses these inputs, so the verdict is the REASON:
  // a dead coverage / prefix / allow-all check would only change the wording.
  const refusedAs = (raw: string, reason: RegExp) => {
    const parsed = mod.parseAllowlistConfig(raw);
    return !parsed.ok && reason.test(parsed.reason);
  };
  check(
    "split CIDRs covering IPv4 refused as allow-all",
    () => refusedAs("0.0.0.0/1, 128.0.0.0/1", /^allow-all: ranges together/),
  );
  check(
    "non-canonical prefix refused as invalid CIDR",
    () => refusedAs("196.0.0.0/08", /^invalid CIDR entry/),
  );
  check(
    "/0 prefixes refused as allow-all prefix",
    () =>
      refusedAs("0.0.0.0/0", /^allow-all prefix refused/) &&
      refusedAs("::/0", /^allow-all prefix refused/),
  );
  check(
    "hop count above the maximum refused",
    () => mod.parseTrustedHops("9") === null,
  );
  check(
    "C1 control stripped from logs",
    () => mod.safeLogValue("a\u0085b") === "a?b",
  );
  return failed;
}

function stkOracle(mod: QueryModule): string[] {
  const failed: string[] = [];
  const answer = (over: Record<string, unknown>) => ({
    MerchantRequestID: "m-1",
    CheckoutRequestID: "ws_CO_1",
    ResultCode: 0,
    ...over,
  });
  const facts = {
    checkoutRequestId: "ws_CO_1",
    merchantRequestId: "m-1",
    resultCode: 0,
    amount: "150.50",
  };
  const verdict = (over: Record<string, unknown>) => {
    try {
      return mod.matchQueryToCallback(answer(over), facts).kind;
    } catch {
      return "threw";
    }
  };
  const expectMismatch = (name: string, over: Record<string, unknown>) => {
    const kind = verdict(over);
    if (kind === "threw") failed.push(`${CRASHED}${name}`);
    else if (kind !== "mismatch") failed.push(name);
  };
  expectMismatch("different checkout reference rejected", {
    CheckoutRequestID: "other",
  });
  expectMismatch("different result code rejected", { ResultCode: 1032 });
  if (verdict({ ResultCode: 4999 }) !== "threw") {
    failed.push("still-processing 4999 is retryable");
  }
  return failed;
}

async function stkHttpOracle(mod: QueryModule): Promise<string[]> {
  const failed: string[] = [];
  const env = {
    MPESA_CONSUMER_KEY: "k",
    MPESA_CONSUMER_SECRET: "s",
    MPESA_PASSKEY: "p",
    MPESA_SHORTCODE: "174379",
    MPESA_ENVIRONMENT: "sandbox",
  };
  const facts = {
    checkoutRequestId: "ws_CO_1",
    merchantRequestId: "m-1",
    resultCode: 0,
    amount: "150.50",
  };
  // An HTTP 400 whose body WOULD confirm the callback must still never be read
  // as a verdict: it is a retryable non-credit (may be our own config).
  const daraja = scriptedDaraja(() =>
    Response.json({
      ResultCode: 0,
      CheckoutRequestID: "ws_CO_1",
      MerchantRequestID: "m-1",
    }, { status: 400 })
  );
  try {
    await mod.verifyMpesaCallback(facts, env, daraja.fetcher, {
      tokenCache: mod.createTokenCache(),
    });
    failed.push("query 4xx is a retryable non-credit");
  } catch (error) {
    if (!(error instanceof mod.MpesaStatusUnavailableError)) {
      failed.push(`${CRASHED}query 4xx is a retryable non-credit`);
    }
  }
  return failed;
}

function bindingOracle(mod: BindingModule): Promise<string[]> {
  const fee = (over: Row) =>
    createFakeDb({
      payments: [{
        id: "p-1",
        tenant_id: "tenant-a",
        payment_reference: "ws_CO_1",
        payment_method: "mpesa",
        amount: "150.50",
        currency: "KES",
        ...over,
      }],
    }).client;
  const facts = {
    checkoutRequestId: "ws_CO_1",
    resultCode: 0,
    amount: "999.00",
  };
  return (async () => {
    const failed: string[] = [];
    if (
      (await mod.bindCallbackToLocalPayment(fee({}), facts)).kind !== "mismatch"
    ) {
      failed.push("amount differing from the stored payment rejected");
    }
    const usd = await mod.bindCallbackToLocalPayment(fee({ currency: "USD" }), {
      ...facts,
      amount: "150.50",
    });
    if (usd.kind !== "mismatch") failed.push("non-KES payment rejected");
    const twice = createFakeDb({
      payments: [
        {
          id: "p-1",
          payment_reference: "ws_CO_1",
          payment_method: "mpesa",
          tenant_id: "t",
        },
        {
          id: "p-2",
          payment_reference: "ws_CO_1",
          payment_method: "mpesa",
          tenant_id: "t",
        },
      ],
    }).client;
    const dup = await mod.bindCallbackToLocalPayment(twice, facts);
    if (dup.kind !== "mismatch" || dup.tenantId !== null) {
      failed.push("duplicate reference is a tenant-less mismatch");
    }
    return failed;
  })();
}

async function handlerOracle(
  mod: HandlerModule,
  query: QueryModule,
): Promise<string[]> {
  const failed: string[] = [];
  const checkout = "ws_CO_1";
  const vars: Record<string, string> = {
    MPESA_WEBHOOK_SECRET: WEBHOOK_SECRET,
    MPESA_CALLBACK_ALLOWED_CIDRS: "196.201.214.200",
    MPESA_CONSUMER_KEY: "k",
    MPESA_CONSUMER_SECRET: "s",
    MPESA_PASSKEY: "p",
    MPESA_SHORTCODE: "174379",
    MPESA_ENVIRONMENT: "sandbox",
  };
  const callback = (amount: string) => ({
    Body: {
      stkCallback: {
        MerchantRequestID: "m-1",
        CheckoutRequestID: checkout,
        ResultCode: 0,
        ResultDesc: "x",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: Number(amount) }, // justified: provider wire format is a JSON number; test double only, production stays exact strings.
            { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
            { Name: "TransactionDate", Value: 20260726120000 },
            { Name: "PhoneNumber", Value: 254700000001 },
          ],
        },
      },
    },
  });
  async function run(
    amount: string,
    providerCode: number,
    options: {
      ip?: string;
      cidrs?: string;
      darajaStatus?: number;
    } = {},
  ) {
    const db = createFakeDb({
      payments: [{
        id: "pay-1",
        tenant_id: "tenant-a",
        invoice_id: "inv-1",
        payment_reference: checkout,
        payment_method: "mpesa",
        status: "pending",
        amount: "150.50",
        currency: "KES",
        metadata: {},
      }],
    });
    const settlement = createFakeSettlement();
    const daraja = scriptedDaraja(() =>
      Response.json({
        MerchantRequestID: "m-1",
        CheckoutRequestID: checkout,
        ResultCode: providerCode,
      }, { status: options.darajaStatus ?? 200 })
    );
    const env = options.cidrs === undefined
      ? vars
      : { ...vars, MPESA_CALLBACK_ALLOWED_CIDRS: options.cidrs };
    const res = await mod.handleMpesaWebhook(
      new Request(
        `https://x.test/mpesa-webhook?s=${WEBHOOK_SECRET}`,
        {
          method: "POST",
          headers: { "x-forwarded-for": options.ip ?? "196.201.214.200" },
          body: JSON.stringify(callback(amount)),
        },
      ),
      (name: string) => env[name],
      {
        supabase: db.client,
        settlementClient: settlement.client,
        // The mutated copy's own verifier: its error classes are the ones the
        // mutated handler tests with instanceof.
        verify: (facts: Parameters<typeof verifyMpesaCallback>[0]) =>
          query.verifyMpesaCallback(facts, env, daraja.fetcher, {
            tokenCache: query.createTokenCache(),
          }),
      },
    );
    return { res, db, settlement };
  }
  const forged = await run("150.50", 1032);
  if (
    forged.res.status !== 403 || forged.settlement.requests.length !== 0 ||
    forged.db.writesTo("payments").length !== 0
  ) failed.push("callback the provider contradicts is not credited");
  const wrongAmount = await run("999.00", 0);
  if (
    wrongAmount.res.status !== 403 ||
    wrongAmount.settlement.requests.length !== 0 ||
    wrongAmount.db.writesTo("payments").length !== 0
  ) {
    failed.push(
      "callback amount differing from the stored payment is not credited",
    );
  }
  const outsider = await run("150.50", 0, { ip: "203.0.113.9" });
  if (
    outsider.res.status !== 403 || outsider.settlement.requests.length !== 0
  ) {
    failed.push("disallowed source IP answers 403 and credits nothing");
  }
  const malformed = await run("150.50", 0, { cidrs: "not-a-cidr" });
  if (
    malformed.res.status !== 503 || malformed.settlement.requests.length !== 0
  ) {
    failed.push("malformed allowlist config answers 503 and credits nothing");
  }
  const outage = await run("150.50", 0, { darajaStatus: 500 });
  if (outage.res.status !== 503 || outage.settlement.requests.length !== 0) {
    failed.push("re-query outage answers a retryable 503 and credits nothing");
  }
  const genuine = await run("150.50", 0);
  if (genuine.res.status !== 200 || genuine.settlement.requests.length !== 1) {
    failed.push("genuine callback is credited");
  }
  return failed;
}

const MUTANTS: readonly (Mutant & {
  readonly oracle:
    | "allowlist"
    | "stk"
    | "stk-http"
    | "binding"
    | "handler"
    | "secret";
})[] = [
  {
    id: "XFF-FIRST-TOKEN (trust the client-supplied first entry)",
    file: "_shared/source-ip-allowlist.ts",
    from: "chain[chain.length - hops]",
    to: "chain[0]",
    oracle: "allowlist",
  },
  {
    id: "SPLIT-CIDR (coverage check disabled)",
    file: "_shared/source-ip-allowlist.ts",
    from: "if (coversAllIpv4(cidrs)) {",
    to: "if (false) {",
    oracle: "allowlist",
  },
  {
    id: "PREFIX-LOOSE (non-canonical prefixes accepted)",
    file: "_shared/source-ip-allowlist.ts",
    from: "const PREFIX = /^(0|[1-9]\\d?)$/;",
    to: "const PREFIX = /^\\d{1,2}$/;",
    oracle: "allowlist",
  },
  {
    id: "XFF-NON-IPV4 (selected entry not validated)",
    file: "_shared/source-ip-allowlist.ts",
    from: 'return parseIpv4(selected) === null ? "" : selected;',
    to: "return selected;",
    oracle: "allowlist",
  },
  {
    id: "HOPS-UNBOUNDED (hop maximum removed)",
    file: "_shared/source-ip-allowlist.ts",
    from: "return hops <= MAX_TRUSTED_HOPS ? hops : null;",
    to: "return hops;",
    oracle: "allowlist",
  },
  {
    id: "LOG-C1 (C1 controls reach logs)",
    file: "_shared/source-ip-allowlist.ts",
    from: '/["\\p{Cc}',
    to: "/[",
    oracle: "allowlist",
  },
  {
    id: "ALLOW-ALL-PREFIX (/0 refusal removed)",
    file: "_shared/source-ip-allowlist.ts",
    from: "if (isAllowAll(entry)) {",
    to: "if (false) {",
    oracle: "allowlist",
  },
  {
    id: "HANDLER-NO-IP-GATE (disallowed source IP accepted)",
    file: "mpesa-webhook/index.ts",
    from: 'if (decision.kind === "denied") {',
    to: "if (false) {",
    oracle: "handler",
  },
  {
    id: "HANDLER-FAIL-OPEN (misconfigured allowlist accepted)",
    file: "mpesa-webhook/index.ts",
    from: 'if (decision.kind === "misconfigured") {',
    to: "if (false) {",
    oracle: "handler",
  },
  {
    id: "HANDLER-OUTAGE-ACK (re-query outage acknowledged)",
    file: "mpesa-webhook/index.ts",
    from:
      '{ status: 503, headers: JSON_HEADERS },\n      );\n    }\n    if (verification.kind !== "confirmed") {',
    to:
      '{ status: 200, headers: JSON_HEADERS },\n      );\n    }\n    if (verification.kind !== "confirmed") {',
    oracle: "handler",
  },
  {
    id: "REQUERY-CHECKOUT (checkout reference not compared)",
    file: "_shared/mpesa-stk-query.ts",
    from: "if (row.CheckoutRequestID !== facts.checkoutRequestId) {",
    to: "if (false) {",
    oracle: "stk",
  },
  {
    id: "REQUERY-RESULTCODE (result code not compared)",
    file: "_shared/mpesa-stk-query.ts",
    from: "if (code !== facts.resultCode) {",
    to: "if (false) {",
    oracle: "stk",
  },
  {
    id: "REQUERY-4999 (still-processing becomes a permanent verdict)",
    file: "_shared/mpesa-stk-query.ts",
    from: "if (code === STILL_PROCESSING_RESULT_CODE) {",
    to: "if (false) {",
    oracle: "stk",
  },
  {
    id: "REQUERY-NON2XX (a non-2xx answer is read as a verdict)",
    file: "_shared/mpesa-stk-query.ts",
    from: "if (!res.ok) {",
    to: "if (false) {",
    oracle: "stk-http",
  },
  {
    id: "BIND-AMOUNT (stored amount not compared)",
    file: "_shared/mpesa-local-binding.ts",
    from:
      'if (authenticatedAmountVerdict(row.amount, facts.amount) !== "match") {',
    to: "if (false) {",
    oracle: "binding",
  },
  {
    id: "BIND-CURRENCY (stored currency not compared)",
    file: "_shared/mpesa-local-binding.ts",
    from: 'if (row.currency !== "KES") {',
    to: "if (false) {",
    oracle: "binding",
  },
  {
    id: "BIND-AMBIGUOUS (duplicate rows tolerated)",
    file: "_shared/mpesa-local-binding.ts",
    from: "if (fees.length + subs.length > 1) {",
    to: "if (false) {",
    oracle: "binding",
  },
  {
    id: "HANDLER-NO-VERIFY (provider verdict ignored)",
    file: "mpesa-webhook/index.ts",
    from: 'if (verification.kind !== "confirmed") {',
    to: "if (false) {",
    oracle: "handler",
  },
  {
    id: "HANDLER-NO-BINDING (stored-payment mismatch ignored)",
    file: "mpesa-webhook/index.ts",
    from: 'if (binding.kind === "mismatch") {',
    to: "if (false) {",
    oracle: "handler",
  },
  {
    id: "HANDLER-STRICT-EQUALITY (secret compared with ===)",
    file: "mpesa-webhook/index.ts",
    from: "dependencies.secretEquals ?? timingSafeEqual",
    to: "dependencies.secretEquals ?? ((a, b) => a === b)",
    oracle: "secret",
  },
];

async function oracleFor(
  kind: (typeof MUTANTS)[number]["oracle"],
  mutant: Mutant | null,
): Promise<string[]> {
  switch (kind) {
    case "allowlist":
      return allowlistOracle(
        await load<AllowlistModule>(mutant, "_shared/source-ip-allowlist.ts"),
      );
    case "stk":
      return stkOracle(
        await load<QueryModule>(mutant, "_shared/mpesa-stk-query.ts"),
      );
    case "stk-http":
      return await stkHttpOracle(
        await load<QueryModule>(mutant, "_shared/mpesa-stk-query.ts"),
      );
    case "binding":
      return await bindingOracle(
        await load<BindingModule>(mutant, "_shared/mpesa-local-binding.ts"),
      );
    case "handler": {
      const dir = await Deno.makeTempDir({ prefix: "mpesa-mutant-" });
      try {
        const handler = await loadFrom<HandlerModule>(
          dir,
          mutant,
          "mpesa-webhook/index.ts",
        );
        // Same directory, same URL: the module instance the handler imported.
        const query = await import(`file://${dir}/_shared/mpesa-stk-query.ts`);
        return await handlerOracle(handler, query as QueryModule);
      } finally {
        await Deno.remove(dir, { recursive: true });
      }
    }
    case "secret": {
      const original = await Deno.readTextFile(
        new URL("mpesa-webhook/index.ts", FUNCTIONS),
      );
      if (mutant) {
        assertEquals(
          original.split(mutant.from).length - 1,
          1,
          `${mutant.id}: the mutated text must occur exactly once`,
        );
      }
      const source = mutant
        ? original.replace(mutant.from, mutant.to)
        : original;
      return secretComparisonProblems(source);
    }
  }
}

Deno.test("mutation proof: unmutated code passes every oracle", async () => {
  for (
    const kind of [
      "allowlist",
      "stk",
      "stk-http",
      "binding",
      "handler",
      "secret",
    ] as const
  ) {
    assertEquals(await oracleFor(kind, null), [], `control ${kind}`);
  }
});

for (const mutant of MUTANTS) {
  Deno.test(`mutation proof: ${mutant.id} is detected`, async () => {
    const failed = verdicts(await oracleFor(mutant.oracle, mutant));
    assert(
      failed.length > 0,
      `mutant ${mutant.id} survived: no oracle check failed`,
    );
  });
}

Deno.test("mutation proof: a mutant that breaks syntax or crashes is never counted as detected", async () => {
  const broken: Mutant = {
    id: "SYNTAX-BREAK",
    file: "_shared/source-ip-allowlist.ts",
    from: "chain[chain.length - hops]",
    to: "chain[chain.length - hops",
    oracle: "allowlist",
  } as Mutant;
  // A module that cannot be imported rejects: the test cannot pass on it.
  let rejected = false;
  try {
    await oracleFor("allowlist", broken);
  } catch {
    rejected = true;
  }
  assert(rejected, "a syntax-broken mutant must be rejected, not detected");

  // A runtime crash inside a check is reported as CRASHED, never as a verdict.
  const crashing: Mutant = {
    id: "RUNTIME-CRASH",
    file: "_shared/source-ip-allowlist.ts",
    from: "chain[chain.length - hops]",
    to: "(() => { throw new Error('boom'); })()",
    oracle: "allowlist",
  } as Mutant;
  const failed = await oracleFor("allowlist", crashing);
  assert(failed.some((entry) => entry.startsWith(CRASHED)), "crash is flagged");
  assertEquals(
    verdicts(failed).includes("spoofed leading XFF token denied"),
    false,
    "a crash is not a detection of the spoof check",
  );
});
