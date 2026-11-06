#!/usr/bin/env python3
"""Mutation proof for the M-Pesa webhook controls (INV-SEC-036).

Unlike supabase/functions/_shared/mpesa-mutation-proof_test.ts (which runs
hand-written oracles against mutated copies), this script runs the REAL
repository suites through the canonical runner (scripts/test-edge-functions.sh)
against a scratch copy of the repository that carries exactly ONE textual
defect, and requires that run to FAIL. The unmutated copy must pass first.

Usage: python3 scripts/mpesa-mutation-proof.py [mutant-id ...]
Exit 0 only when the baseline passes and every selected mutant is killed.
Nothing in the working tree is modified; all mutation happens in a temporary
directory under $TMPDIR.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), ".."))
SUITES = [
    "supabase/functions/mpesa-webhook",
    "supabase/functions/_shared/mpesa-local-binding_test.ts",
    "supabase/functions/_shared/mpesa-reference-handoff_test.ts",
    "supabase/functions/_shared/mpesa-stk-query_test.ts",
    "supabase/functions/_shared/source-ip-allowlist_test.ts",
    "supabase/functions/_shared/validate-mpesa-allowlist_test.ts",
    "supabase/functions/initiate-mpesa-payment/callback-url_test.ts",
    "supabase/functions/_shared/mobile-money-amount-mismatch_test.ts",
]
H = "supabase/functions/mpesa-webhook/index.ts"
S = "supabase/functions/mpesa-webhook/settlement.ts"
L = "supabase/functions/mpesa-webhook/webhook-log.ts"
P = "supabase/functions/mpesa-webhook/payload.ts"
R = "supabase/functions/_shared/mpesa-reference-handoff.ts"
Q = "supabase/functions/_shared/mpesa-stk-query.ts"
B = "supabase/functions/_shared/mpesa-local-binding.ts"
A = "supabase/functions/_shared/source-ip-allowlist.ts"
W = "supabase/functions/_shared/mpesa-webhook-secret.ts"
V = "supabase/functions/_shared/validate-mpesa-allowlist.ts"
M = "supabase/functions/_shared/mobile-money-payment-state.ts"

# id, file, text that must occur `count` times, replacement
MUTANTS = [
    ("validator-startup-guard-skipped", V, "  if (!startup.ok) return { code: 1, lines: [`REJECT: ${startup.reason}`] };\n", "", 1),
    ("closed-subscription-row-review-removed", H, "[existingPayment, existingSub].find(", "[existingPayment].find(", 1),
    ("requery-skipped", H, 'if (verification.kind !== "confirmed") {', "if (false) {", 1),
    # Round 21: "rejected-repair-tenant-dropped" (`rejectedReservationTenantId ?? reservationTenantId`
    # -> `reservationTenantId`) was removed: both variables are assigned from the same row in
    # acceptLocalReservation, so the mutant is behaviourally equivalent and can never be killed.
    ("handler-secret-normalisation-removed", H, 'const webhookSecret = normalizeWebhookSecret(\n    readEnv(\"MPESA_WEBHOOK_SECRET\"),\n  );', 'const webhookSecret = readEnv(\"MPESA_WEBHOOK_SECRET\");', 1),
    ("documentation-range-allowed", A, '  ["192.0.2.0", 24], // documentation (TEST-NET-1)\n', "", 1),
    ("prefix-zero-mask-raw-shift", A, "return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;", "return (0xffffffff << (32 - prefix)) >>> 0;", 1),
    ("secret-floor-removed", W, "secret.trim().length >= MIN_WEBHOOK_SECRET_LENGTH", "true", 1),
    ("null-currency-accepted-in-binding", B, 'if (row.currency !== "KES") {', 'if (row.currency !== undefined && row.currency !== null && row.currency !== "KES") {', 1),
    ("null-currency-accepted-in-repair", H, 'const accepted = row.currency === "KES"\n', 'const accepted = (row.currency ?? "KES") === "KES"\n', 1),
    ("secret-trim-removed-in-normalizer", W, "typeof secret === \"string\" ? secret.trim() : undefined", "secret ?? undefined", 1),
    ("secret-trim-removed-in-floor", W, "secret.trim().length >= MIN_WEBHOOK_SECRET_LENGTH", "secret.length >= MIN_WEBHOOK_SECRET_LENGTH", 1),
    ("secret-plain-equality", H, "dependencies.secretEquals ?? timingSafeEqual", "((a: string, b: string) => a === b)", 1),
    ("xff-leftmost-token", A, "chain[chain.length - hops]", "chain[0]", 1),
    ("hop-cap-removed", A, "return hops <= MAX_TRUSTED_HOPS ? hops : null;", "return hops;", 1),
    ("amount-comparison-removed", Q, "if (!queried || !facts.amount || queried !== facts.amount) {", "if (false) {", 1),
    ("utc-plus-3-removed", Q, "now.getTime() + 3 * 3_600_000", "now.getTime() + 0 * 3_600_000", 1),
    ("production-base-url-wrong", Q, 'const BASE_URL_PRODUCTION = "https://api.safaricom.co.ke";', 'const BASE_URL_PRODUCTION = "https://sandbox.safaricom.co.ke";', 1),
    ("environment-allow-list-removed", Q, 'if (environment !== "production" && environment !== "sandbox") {', "if (false) {", 1),
    ("query-call-network-catch-removed", Q,
     'if (error instanceof MpesaStatusUnavailableError) throw error;\n    throw new MpesaStatusUnavailableError("M-Pesa status query unavailable");',
     "throw error;", 1),
    ("4xx-treated-as-permanent-403", Q,
     "res.status >= 400 && res.status < 500 && res.status !== 408 &&\n      res.status !== 429",
     "false", 1),
    ("binding-both-tables-allowed", B, "if (fees.length + subs.length > 1) {", "if (fees.length > 1 || subs.length > 1) {", 1),
    ("startup-report-removed", H, "if (startupProblem) console.error(startupProblem);", "", 1),
    ("unrecorded-403-not-retryable", H, "if (!recorded) return recordUnavailableResponse();", "", 3),
    ("pre-confirmation-error-acked", H, "if (!confirmedFacts) {", "if (false) {", 1),
    ("receipt-written-before-settlement", S, "const priorMetadata =",
     'await client.from("payments").update({ receipt_number: _receiptNumber }).eq("id", pendingPayment.id);\n    const priorMetadata =', 1),
    ("error-log-looks-up-tenant", L, "    const checkoutRequestId = isValidMpesaCallback(rawBody)",
     '    await supabase.from("payments").select("tenant_id").eq("payment_reference", "x");\n    const checkoutRequestId = isValidMpesaCallback(rawBody)', 1),
    ("reference-length-cap-removed", P, "stk.CheckoutRequestID.length <= MAX_REFERENCE_LENGTH &&", "true &&", 1),
    ("empty-reference-coerced", S, "const providerReference = explicitReference ?? pending.payment_reference;",
     'const providerReference = explicitReference ?? pending.payment_reference ?? "x";', 1),
    ("log-char-class-narrowed", A, "\\p{Cf}", "", 1),
    ("allow-all-refusal-removed", A, "if (isAllowAll(entry)) {", "if (false) {", 1),
    ("disallowed-ip-accepted", H, 'if (decision.kind === "denied") {', "if (false) {", 1),
    ("malformed-config-accepted", H, 'if (decision.kind === "misconfigured") {', "if (false) {", 1),
    ("requery-outage-acked", H,
     '{ status: 503, headers: JSON_HEADERS },\n      );\n    }\n    if (verification.kind !== "confirmed") {',
     '{ status: 200, headers: JSON_HEADERS },\n      );\n    }\n    if (verification.kind !== "confirmed") {', 1),
    ("settled-replay-writes-payments", H, "binding.storedAmount,\n        CheckoutRequestID,\n      );\n    }\n\n    if (existingSub && ResultCode === 0) {",
     "binding.storedAmount,\n        CheckoutRequestID,\n      );\n      await supabase.from(\"payments\").update({ receipt_number: \"x\" }).eq(\"id\", existingPayment.id);\n    }\n\n    if (existingSub && ResultCode === 0) {", 1),
    # Round 23: the idempotency lookups are keyed on the bound row id (see
    # bound-payment-id-lookup-dropped), so removing their tenant predicate alone is
    # behaviourally equivalent and was dropped; the pending lookups keep a tenant mutant.
    ("process-callback-tenant-scope-removed", H, '): Q => query.eq("tenant_id", boundTenantId);', "): Q => query;", 1),
    ("unowned-short-circuit-removed", H, "if (binding.tenantId === null) {", "if (false) {", 1),
    ("repair-amount-gate-ignored", R, "!options.acceptLocalReservation(exactLocal)", "false", 1),
    ("alias-empty-field-accepted", R, 'typeof field === "string" && field.length > 0', 'typeof field === "string"', 1),
    ("fee-failed-claim-pending-guard-removed", S,
     '.eq("tenant_id", pendingPayment.tenant_id)\n    .eq("payment_reference", providerReference)\n    .eq("payment_method", "mpesa")\n    .eq("status", "pending")',
     '.eq("tenant_id", pendingPayment.tenant_id)\n    .eq("payment_reference", providerReference)\n    .eq("payment_method", "mpesa")', 1),
    ("subscription-claim-pending-guard-removed", S,
     '.eq("tenant_id", pending.tenant_id)\n    .eq("payment_reference", providerReference)\n    .eq("payment_method", "mpesa")\n    .eq("status", "pending")',
     '.eq("tenant_id", pending.tenant_id)\n    .eq("payment_reference", providerReference)\n    .eq("payment_method", "mpesa")', 1),
    ("revert-tenant-scope-removed", S, '    .eq("tenant_id", tenantId)\n    .eq("status", "completed");',
     '    .eq("status", "completed");', 1),
    ("startup-report-blames-allowlist-always", A, "    ? TRUSTED_HOPS_ENV\n    : ", '    ? "MPESA_CALLBACK_ALLOWED_CIDRS"\n    : ', 1),
    ("log-quote-not-neutralised", A, '/["\\p{Cc}', '/[\\p{Cc}', 1),
    ("config-reason-raw-entry", A, "invalid CIDR entry: ${safeLogValue(entry)}", "invalid CIDR entry: ${entry}", 1),
    ("receipt-gates-credit", S, "(!isCreditableCompletion || !providerAmount)", "(!isCreditableCompletion || !_receiptNumber || !providerAmount)", 1),
    ("receipt-required-in-payload", P, 'new Set(["Amount", "TransactionDate", "PhoneNumber"])', 'new Set(["Amount", "TransactionDate", "PhoneNumber", "MpesaReceiptNumber"])', 1),
    ("unowned-log-takes-bare-event-id", L, "tenantId ? checkoutRequestId : `unowned:${checkoutRequestId}`", "checkoutRequestId", 1),
    ("repair-failure-tenant-dropped", H, "boundTenantId ?? reservationTenantId,", "boundTenantId,", 1),
    ("unverified-log-no-dedup-key", L, ": `unverified:${outcome}:${facts.checkoutRequestId}`,", ": null,", 1),
    ("unverified-key-tenant-dropped", L, "? `unverified:${outcome}:${tenantId}:${facts.checkoutRequestId}`", "? `unverified:${outcome}:${facts.checkoutRequestId}`", 1),
    ("error-log-keeps-tenantless-raw-body", L, "raw: tenantId ? (rawBody ?? null) : null,", "raw: rawBody ?? null,", 1),
    # Round 23: ambiguity is resolved by the server-authored initiation identity, never by status.
    ("binding-ambiguity-ignored", B, "if (fees.length + subs.length > 1) {", "if (false) {", 1),
    ("binding-fee-identity-by-status", B, "feeInitiationIdentityMatches(row, facts.merchantRequestId)", 'row.status === "pending"', 1),
    ("binding-fee-identity-outcome-unchecked", B, 'stored.provider_outcome === "accepted" &&\n    ', "", 1),
    ("binding-alias-tenant-unchecked", B, "row.tenant_id === alias.tenantId", "true", 1),
    ("binding-scan-limit-ignored", B, "allFees.length >= RESOLUTION_SCAN_LIMIT ||", "false ||", 1),
    ("bound-payment-id-lookup-dropped", H, '        .eq("id", binding.paymentId)\n', "", 2),
    ("process-callback-id-scope-dropped", H, 'query.eq("id", boundPayment.id)', "query", 1),
    ("repair-guard-ignores-subscription-table", H, 'return await held("subscription_payments");', "return fees;", 1),
    ("secret-gate-reads-allowlist-first", H, "const presentedSecret = [", "readEnv(ALLOWLIST_SETTING);\n  const presentedSecret = [", 1),
    ("verifier-credentials-not-forwarded", H, "QUERY_ENV_NAMES.map((name) => [name, readEnv(name)]),", "QUERY_ENV_NAMES.map((name) => [name, undefined]),", 1),
    ("receipt-value-validated-as-authority", P, "const valueOptional = isReceipt || !isRequired;", "const valueOptional = !isReceipt && !isRequired;", 1),
    ("result-code-fraction-accepted", Q, "parsedCode !== null && Number.isSafeInteger(parsedCode)", "parsedCode !== null", 1),
    # Round 16
    ("contradicted-callback-made-retryable", H,
     'JSON.stringify({ error: "Callback not confirmed by provider" }),\n        { status: 403,',
     'JSON.stringify({ error: "Callback not confirmed by provider" }),\n        { status: 503,', 1),
    ("unusable-amount-proof-accepted", M,
     'return authenticatedAmountVerdict(expectedAmount, callbackAmount) !== "match";',
     'return authenticatedAmountVerdict(expectedAmount, callbackAmount) === "mismatch";', 1),
    ("missing-secret-reaches-comparator", H, "if (!presentedSecret) {", "if (false) {", 1),
    ("reservation-tenant-keeps-empty-string", H,
     "rejectedReservationTenantId = nonEmptyTenantId(row.tenant_id);",
     "rejectedReservationTenantId = row.tenant_id ?? null;", 1),
    ("6to4-relay-range-allowed", A, '  ["192.88.99.0", 24], // deprecated 6to4 relay anycast (RFC 7526)\n', "", 1),
    ("address-cap-raised-to-1m", A, "export const MAX_TOTAL_ADDRESSES = 1 << 17;", "export const MAX_TOTAL_ADDRESSES = 1 << 20;", 1),
    ("is-ip-allowed-trims-input", A, "const address = parseIpv4(ip);", "const address = parseIpv4(ip.trim());", 1),
    ("subscription-settle-empty-tenant-guard-removed", S, "if (!pending.tenant_id) {", "if (false) {", 1),
    ("extra-callback-item-fatal", P, "if (!known.has(item.Name)) continue;", "if (!known.has(item.Name)) return null;", 1),
    ("extra-item-value-required", P, "const valueOptional = isReceipt || !isRequired;", "const valueOptional = isReceipt;", 1),
    ("unknown-result-code-pending", P, '      return "failed";\n  }\n}', '      return "pending";\n  }\n}', 1),
    ("receipt-write-not-compare-and-set", S, "if (typeof payment.receipt_number === \"string\") {", "if (false) {", 1),
    ("captured-non-completed-row-replayed", H, "if (closedRow && ResultCode === 0) {", "if (false) {", 1),
    ("closed-row-guard-widened-to-all-non-completed", H, 'row && (row.status === "failed" || row.status === "cancelled")', 'row && row.status !== "completed"', 1),
    ("zero-prefix-spelling-missed", A, "Number(prefixText) === 0", "prefixText === \"0\"", 1),
]


def copy_repo(dest):
    os.makedirs(os.path.join(dest, "scripts"))
    shutil.copy(os.path.join(ROOT, "scripts/test-edge-functions.sh"), os.path.join(dest, "scripts"))
    for name in (".deno-version", "deno.lock", "package.json"):
        shutil.copy(os.path.join(ROOT, name), dest)
    spec = "backend/src/finance/payments-write.service.spec.ts"
    os.makedirs(os.path.join(dest, os.path.dirname(spec)))
    shutil.copy(os.path.join(ROOT, spec), os.path.join(dest, spec))
    os.makedirs(os.path.join(dest, "supabase"))
    shutil.copytree(os.path.join(ROOT, "supabase/functions"), os.path.join(dest, "supabase/functions"))
    shutil.copytree(os.path.join(ROOT, "supabase/migrations"), os.path.join(dest, "supabase/migrations"))


# A mutant that merely fails to run (undefined identifier, syntax or type
# error, unresolvable import) fails the suites for the wrong reason. Only an
# assertion/behavioural failure is a kill, so these markers disqualify it.
CRASH_MARKERS = re.compile(
    r"ReferenceError|SyntaxError|error: (?:Uncaught|TS\d+)|Module not found|Cannot find (?:module|name)"
)
# A runtime TypeError and friends are what a mutant raises when it merely
# breaks a call; that is a wrong-reason failure unless a test ALSO failed on
# an explicit assertion.
RUNTIME_ERROR_MARKERS = re.compile(
    r"TypeError|RangeError|URIError|EvalError|is not a function|is not defined"
    r"|Cannot read propert|Cannot destructure"
)
# Deno assertions raise AssertionError; the hand-rolled assert() helpers in
# source-ip-allowlist_test.ts throw a plain Error, reported as "error: Error:".
ASSERTION_MARKER = re.compile(r"AssertionError|error: Error: ")


def crash_reason(lines):
    hard = next((l.strip() for l in lines if CRASH_MARKERS.search(l)), None)
    if hard:
        return hard
    if any(ASSERTION_MARKER.search(l) for l in lines):
        return None
    runtime = next((l.strip() for l in lines if RUNTIME_ERROR_MARKERS.search(l)), None)
    if runtime:
        return runtime
    return "no AssertionError in the failing output: killed for an unproven reason"


def run_suites(repo):
    env = {k: v for k, v in os.environ.items() if k in ("PATH", "HOME", "TMPDIR")}
    proc = subprocess.run(
        ["bash", "scripts/test-edge-functions.sh", *SUITES],
        cwd=repo, env=env, capture_output=True, text=True,
    )
    lines = (proc.stdout + proc.stderr).splitlines()
    summary = next((l for l in reversed(lines) if "passed" in l and "failed" in l), lines[-1] if lines else "")
    if proc.returncode != 0 and os.environ.get("MPESA_MUTATION_VERBOSE"):
        print("\n".join([l for l in lines if not l.startswith("Download")][-40:]))
    return proc.returncode, summary, crash_reason(lines)


def failed_count(summary):
    match = re.search(r"(\d+) failed", summary)
    return int(match.group(1)) if match else 0


def main():
    wanted = set(sys.argv[1:])
    selected = [m for m in MUTANTS if not wanted or m[0] in wanted]
    unknown = wanted - {m[0] for m in MUTANTS}
    if unknown:
        print(f"unknown mutant(s): {sorted(unknown)}")
        return 2
    survivors = []
    with tempfile.TemporaryDirectory(prefix="mpesa-mutation-", dir=os.environ.get("TMPDIR")) as scratch:
        base = os.path.join(scratch, "base")
        copy_repo(base)
        code, summary, _ = run_suites(base)
        print(f"BASELINE (unmutated copy): exit {code} | {summary}")
        if code != 0:
            print("baseline must pass before mutants mean anything")
            return 1
        for mid, rel, old, new, count in selected:
            repo = os.path.join(scratch, mid)
            copy_repo(repo)
            path = os.path.join(repo, rel)
            with open(path, encoding="utf-8") as fh:
                source = fh.read()
            if source.count(old) != count:
                print(f"MUTANT {mid}: INVALID (expected {count} occurrence(s), found {source.count(old)})")
                survivors.append(mid)
                continue
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(source.replace(old, new))
            code, summary, crash = run_suites(repo)
            if code == 0:
                survivors.append(mid)
                print(f"MUTANT {mid}: SURVIVED (suites still pass: {summary})")
            elif crash:
                survivors.append(mid)
                print(f"MUTANT {mid}: CRASHED, NOT KILLED (invalid mutant: {crash}) | {summary}")
            elif failed_count(summary) == 0:
                # A crash, syntax error or runner failure is not a kill: the
                # mutant must be rejected by an assertion, not break the build.
                survivors.append(mid)
                print(f"MUTANT {mid}: CRASHED, NOT KILLED (exit {code}, no failed test) | {summary}")
            else:
                print(f"MUTANT {mid}: KILLED (exit {code}) | {summary}")
            shutil.rmtree(repo)
    if survivors:
        print(f"RESULT: {len(survivors)} mutant(s) not killed: {survivors}")
        return 1
    print(f"RESULT: all {len(selected)} mutants killed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
