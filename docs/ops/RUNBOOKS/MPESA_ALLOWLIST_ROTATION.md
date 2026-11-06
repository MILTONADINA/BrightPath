# M-Pesa callback allowlist: rotating the list

Clause: INV-SEC-036. Function: `supabase/functions/mpesa-webhook`. Response
table and the re-query behaviour: `docs/api/WEBHOOKS.md`.

The allowlist is defence in depth only, never authentication. The control that
decides a state change is the server-side Daraja STK Push Query. A wrong list
cannot credit a forged payment, but it can drop real callbacks.

## Release authority first

`mpesa-webhook` is wrapped by `supabase/functions/_shared/release-contained-serve.ts`.
On a hosted project it answers `EDGE_RELEASE_AUTHORITY_UNAVAILABLE` (503) before
any handler code runs until the release authority admits the function. Nothing
below is observable, and no setting below may be applied, until that admission
exists (`docs/dev/ENVIRONMENT.md`: in the no-profile state, do not set callback
URLs or Edge provider secrets as a substitute for release authority). Local
validation (the validator command in step 2 of "Rotating") is always allowed.

## Settings

- `MPESA_CALLBACK_ALLOWED_CIDRS`: IPv4 CIDRs separated by commas or whitespace
  (a bare address means /32), e.g. `196.201.214.200, 196.201.214.206` (two hosts the original source listed; the
  example is syntax only, take real values from the Daraja portal). No
  default in source. Unset, empty, malformed, IPv6, `/0`, a union covering all
  IPv4, a non-canonical prefix (`/08`) or host bits set (`1.2.3.4/24`) answer
  503 `MPESA_ALLOWLIST_NOT_CONFIGURED` after the secret gate. Never fails open.
- Breadth guard (also 503, same code): the parser refuses a prefix shorter than
  /16, any range touching non-public space (this-network 0/8, private 10/8,
  172.16/12 and 192.168/16, CGNAT 100.64/10, loopback, link-local, IETF
  192.0.0/24, documentation 192.0.2/24, 192.88.99/24 (6to4 relay), 198.51.100/24 and 203.0.113/24, benchmarking 198.18/15, multicast and reserved 224/3), and a list
  whose union exceeds 2^17 addresses. These guards cannot be overridden by
  configuration; a legitimate Safaricom range outside them is the only thing
  the list can express.
- IPv6 and IPv4-mapped IPv6 clients (`::ffff:a.b.c.d`) are always denied (403):
  the list is IPv4 only and does not unwrap mapped addresses.
- `MPESA_WEBHOOK_SECRET` (not part of rotation but checked first): at least 32
  characters; a shorter or unset value answers 503 `Webhook secret not
  configured` for every callback.
- `MPESA_CALLBACK_TRUSTED_HOPS`: optional integer 1..8 (default 1). Invalid
  answers the same 503.
- Client IP is read from `x-forwarded-for`: the entry HOPS from the right.
  Entries to the left are client-supplied and are never selected; but an EMPTY
  entry anywhere in the chain (`a,,b`) denies the request outright. Supabase does not
  document this header as unforgeable, hence defence in depth only.

## Rotating

1. Get the new ranges from the Safaricom Daraja portal, the only source the
   original code cited (no other channel is verified here); record the exact
   portal page and date in the change ticket.
2. Validate the PROPOSED union offline before installing it, with the same
   parser and guards the webhook runs
   (`supabase/functions/_shared/source-ip-allowlist.ts`), under the locked Deno
   invocation (frozen `deno.lock`, empty environment, no permission flags, no
   network, no env):

   ```
   bash scripts/validate-mpesa-allowlist.sh '<proposed value>' [<trusted hops>]
   printf '%s' '<proposed value>' | bash scripts/validate-mpesa-allowlist.sh -
   ```

   It prints `ACCEPT` followed by the parsed ranges (exit 0), or
   `REJECT: <exact reason>` (exit 1); wrong usage exits 2. Install only a value
   that prints `ACCEPT`. The wrapper's ACCEPT and REJECT exit codes are checked
   by gate `[12]` in `scripts/ci-local-gates.sh`, and the validator's tests are
   `supabase/functions/_shared/validate-mpesa-allowlist_test.ts`.
   `source-ip-allowlist_test.ts` checks the fixed test configuration only, not
   an operator's value.
3. Set the UNION of old and new ranges as the Edge secret
   `MPESA_CALLBACK_ALLOWED_CIDRS` through the owner-authorised, release-admitted
   secret procedure (see "Release authority first"). Do not run ad-hoc CLI or
   dashboard secret commands outside that procedure.
4. No code deploy is needed: the function re-reads the environment on every
   request, so the new value applies once the platform has propagated the
   secret change. (Only the startup log line is emitted at boot.) Watch logs for
   `Accepted request from IP` with a new-range address and no
   `REJECTED — unauthorized source IP` for Safaricom traffic.
5. Once Safaricom confirms the old ranges are retired, remove them the same way.
6. 503 `MPESA_ALLOWLIST_NOT_CONFIGURED`: the startup log line
   `<SETTING> invalid at startup: <reason>` names the setting
   (`MPESA_CALLBACK_ALLOWED_CIDRS` or `MPESA_CALLBACK_TRUSTED_HOPS`) and the
   reason. Fix the value; do not deploy code.
7. Callbacks rejected while the list was wrong are not known to be retried by
   Safaricom. There is NO automatic STK-query settlement (this is the unmet
   R-M2 requirement recorded in INV-SEC-036): a rejected callback leaves the
   payment `pending`. Use the `webhook_logs` rows and the Daraja transaction
   status query to see what was paid, then recover by flow:
   - Student-fee payments (`payments` table): a finance user settles each with
     `POST payments/:id/reconcile`, supplying the M-Pesa receipt number. That
     endpoint reads `payments` (`payment-reconcile-write.helper.ts`), does not
     read `webhook_logs` and does not query Daraja itself.
   - Owner-subscription payments (`subscription_payments` table): that
     endpoint does NOT see these rows, so it cannot recover them. No
     subscription recovery path exists in this repository. Escalate to the
     platform owner for a reviewed manual correction; do not edit the table
     ad hoc. This gap is tracked as a CTO-filed follow-up branch (name to be supplied by the CTO), not a documented procedure.

## Daraja status query answers a 4xx

The status re-query (`supabase/functions/_shared/mpesa-stk-query.ts`) treats a
4xx other than 401/403 (and other than 408/429) as a retryable non-credit
(callback answer 503) reported as an operator problem, not as a verdict about
the payment. Daraja may use a 4xx for an unknown CheckoutRequestID, but it may
equally be our own wrong shortcode, passkey, timestamp or base URL, and which
status Daraja uses for which is not verified here. Treating it as definitive
would permanently drop real payments over our own misconfiguration. A forged
callback is still never credited, because no confirmation ever arrives. When the
log shows `M-Pesa status query rejected (HTTP 4xx)`, check `MPESA_SHORTCODE`,
`MPESA_PASSKEY` and `MPESA_ENVIRONMENT`; do not deploy code.

## Header evidence capture

Required before the allowlist is relied on (launch gate in `docs/audit/SIGN_OFF.md`
owner gates, item 3). Record in the change ticket, after the function is admitted:

1. Date, project ref, and the function version/deploy identifier.
2. One real or sandbox Safaricom callback's `x-forwarded-for` as logged by the
   `REJECTED — unauthorized source IP` or `Accepted request from IP` line
   (the log shows the evaluated entry, the entry count and the chain tail).
3. The hop count that selects Safaricom's address in that chain
   (`MPESA_CALLBACK_TRUSTED_HOPS`), and the source of the Safaricom ranges.

Without this evidence the allowlist remains an unverified guard; the Daraja
status re-query is unaffected.
