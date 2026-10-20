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
import {
  createFakeDb,
  createFakeSettlement,
  type Row,
  scriptedDaraja,
  secretComparisonProblems,
} from "../mpesa-webhook/test-support.ts";
import { createTokenCache, verifyMpesaCallback } from "./mpesa-stk-query.ts";

const FUNCTIONS = new URL("../", import.meta.url);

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
    const path = `${dir}/${mutant.file}`;
    const source = await Deno.readTextFile(path);
    assertEquals(
      source.split(mutant.from).length - 1,
      1,
      `${mutant.id}: the mutated text must occur exactly once`,
    );
    await Deno.writeTextFile(path, source.replace(mutant.from, mutant.to));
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
  check(
    "split CIDRs covering IPv4 refused",
    () => !mod.parseAllowlistConfig("0.0.0.0/1, 128.0.0.0/1").ok,
  );
  check(
    "non-canonical prefix refused",
    () => !mod.parseAllowlistConfig("10.0.0.0/08").ok,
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
          payment_reference: "ws_CO_1",
          payment_method: "mpesa",
          tenant_id: "t",
        },
        {
          payment_reference: "ws_CO_1",
          payment_method: "mpesa",
          tenant_id: "t",
        },
      ],
    }).client;
    let ambiguous = false;
    try {
      await mod.bindCallbackToLocalPayment(twice, facts);
    } catch {
      ambiguous = true;
    }
    if (!ambiguous) failed.push("ambiguous lookup is an error");
    return failed;
  })();
}

async function handlerOracle(mod: HandlerModule): Promise<string[]> {
  const failed: string[] = [];
  const checkout = "ws_CO_1";
  const vars: Record<string, string> = {
    MPESA_WEBHOOK_SECRET: "sec",
    MPESA_CALLBACK_ALLOWED_CIDRS: "196.201.214.200",
    MPESA_CONSUMER_KEY: "k",
    MPESA_CONSUMER_SECRET: "s",
    MPESA_PASSKEY: "p",
    MPESA_SHORTCODE: "174379",
    MPESA_ENVIRONMENT: "sandbox",
  };
  const callback = (amount: number) => ({
    Body: {
      stkCallback: {
        MerchantRequestID: "m-1",
        CheckoutRequestID: checkout,
        ResultCode: 0,
        ResultDesc: "x",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: amount },
            { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
            { Name: "TransactionDate", Value: 20260726120000 },
            { Name: "PhoneNumber", Value: 254700000001 },
          ],
        },
      },
    },
  });
  async function run(amount: number, providerCode: number) {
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
      })
    );
    const res = await mod.handleMpesaWebhook(
      new Request("https://x.test/mpesa-webhook?s=sec", {
        method: "POST",
        headers: { "x-forwarded-for": "196.201.214.200" },
        body: JSON.stringify(callback(amount)),
      }),
      (name: string) => vars[name],
      {
        supabase: db.client,
        settlementClient: settlement.client,
        verify: (facts: Parameters<typeof verifyMpesaCallback>[0]) =>
          verifyMpesaCallback(facts, vars, daraja.fetcher, {
            tokenCache: createTokenCache(),
          }),
      },
    );
    return { res, db, settlement };
  }
  const forged = await run(150.5, 1032);
  if (
    forged.res.status !== 403 || forged.settlement.requests.length !== 0 ||
    forged.db.writesTo("payments").length !== 0
  ) failed.push("callback the provider contradicts is not credited");
  const wrongAmount = await run(999, 0);
  if (
    wrongAmount.res.status !== 403 ||
    wrongAmount.settlement.requests.length !== 0 ||
    wrongAmount.db.writesTo("payments").length !== 0
  ) {
    failed.push(
      "callback amount differing from the stored payment is not credited",
    );
  }
  const genuine = await run(150.5, 0);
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
    from: "\\u007f-\\u009f",
    to: "\\u007f",
    oracle: "allowlist",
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
    from: "if ((data?.length ?? 0) > 1) {",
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
    case "handler":
      return await handlerOracle(
        await load<HandlerModule>(mutant, "mpesa-webhook/index.ts"),
      );
    case "secret": {
      const original = await Deno.readTextFile(
        new URL("mpesa-webhook/index.ts", FUNCTIONS),
      );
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
