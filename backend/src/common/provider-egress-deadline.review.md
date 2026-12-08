Import download deadline review (SEC-015 follow-up)

Historical review below. B60-R3 follow-up: the absolute deadline now lives in
the shared finance GET entry, and this common entry forwards to it. MTN/Airtel
status queries therefore receive their declared 8000 ms budget without opting
into a second wrapper; missing timeouts use 10000 ms. INV-SEC-120 records
CTO-EGRESS-CONNTEST-BUDGET-001. Current bounded evidence and the unchanged MoMo
POST limitation are in docs/evidence/b60-fix-b-review.md.

Implementation

The import processor supplies deadlineMs: 30000 and timeoutMs: 30000, retaining MAX_IMPORT_FILE_BYTES. The common wrapper starts its unref'ed timer before DNS, rejects with ProviderEgressTimeoutError, destroys an existing request on expiry, prevents a late DNS result from opening a socket, and clears the timer in finally. The finance egress guard and address pinning are unchanged. The existing queues transport module exports its existing HTTPS primitive for reuse; no second raw network import or census exception is introduced.

INV-VERIFY-013 sweep

Production providerEgressGet consumers found across the repository:
- backend/src/queues/processors/import.processor.ts:85: caller-supplied file URL; now an absolute 30000 ms bound, including DNS and the entire buffered response.
- backend/src/finance/payment-provider-query-http.helper.ts:307: MTN tenant collection_url status response; timeoutMs only, no absolute bound. Reported, not edited: finance is outside the worker's authorized paths.
- backend/src/finance/payment-provider-query-http.helper.ts:336: Airtel tenant collection_url status response; timeoutMs only, no absolute bound. Reported, not edited: finance is outside the worker's authorized paths.

The common deadline wrapper is the additional forwarding caller, not an independent business URL source. Test callers use injected transports. The other guard consumer, backend/src/finance/momo-request-to-pay.helper.ts:118, calls vetProviderEgress then axios.post at :120 with timeout: 15000 at :136, but no AbortSignal absolute deadline; the response is buffered, not an explicitly streaming API. No absolute bound is established by this review; reported outside authorized paths rather than claiming its socket timeout is absolute. vetProviderEgress itself performs DNS vetting, not a download.

Invariant review

No existing PLATFORM_INVARIANTS_SPEC.md clause was found stating that an outbound call to a tenant-influenced host has an absolute time bound. INV-SEC-081 and INV-SEC-098 govern destination vetting/pinning/redirects, not wall-clock bounds. INV-SEC-025 requires bounded native Auth refresh timeouts, not this general outbound-host guarantee. No clause ID was invented; assignment remains with the CTO.

Verification scope

Local Jest, eslint, typecheck and census results are diagnostic checks, not canonical backend closure or release evidence. The command log contains the initial failing trickle regression, passing run, expected timer-removal mutation failure, HEAD restoration and restored passing run.
