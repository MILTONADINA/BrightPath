# M-Pesa callback allowlist: configuration and rotation

Clause: INV-SEC-036. Function: `supabase/functions/mpesa-webhook`.

## What is configured

- `MPESA_CALLBACK_ALLOWED_CIDRS`: comma or whitespace separated IPv4 CIDRs
  (a bare address means /32). Example: `196.201.214.200, 196.201.212.0/24`.
- `MPESA_CALLBACK_TRUSTED_HOPS`: optional integer 1..8 (default 1); invalid
  values also answer 503.
- `MPESA_WEBHOOK_SECRET`: separate path/query secret, unchanged.
- No default exists in source. Unset, empty, any malformed entry, IPv6 entries,
  `/0` ranges (`0.0.0.0/0`, `::/0`, refused as allow-all), or a network address with host bits set (`1.2.3.4/24`) make every
  request answer 503 with body code `MPESA_ALLOWLIST_NOT_CONFIGURED`. At startup
  the function logs the reason and keeps serving (so it can answer 503); it
  never fails open.
- This 503 differs from the containment 503 `EDGE_RELEASE_AUTHORITY_UNAVAILABLE`
  (see `docs/runbooks/mpesa-failures.md`): check the body `code`.

## What the allowlist is (and is not)

The allowlist is defence in depth only. It is NOT authentication. The control
that decides whether a callback may change state is the server-side Daraja STK
Push Query re-query (needs `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`,
`MPESA_PASSKEY`, `MPESA_SHORTCODE`, `MPESA_ENVIRONMENT` on the function). If
the re-query cannot be completed the function answers 503 with `ResultCode` 1
(retryable, nothing credited); if Daraja contradicts the callback it answers
403 (nothing changed).

## Which IP is checked

The `x-forwarded-for` header, the only pattern Supabase documents for hosted
Edge Functions. Each proxy appends its TCP peer on the right, so the client is
the entry `MPESA_CALLBACK_TRUSTED_HOPS` from the right (default 1 = rightmost).
Entries to the left are client-supplied and ignored. A chain shorter than the
hop count, an empty token, or a non-IPv4 entry is denied. `x-real-ip` and
`cf-connecting-ip` are not read.

No Supabase document guarantees this header is unforgeable, which is why the
allowlist never authenticates by itself.

Before relying on the allowlist to cut noise, capture evidence for the change
ticket:
1. A sandbox or real Daraja callback and the `x-forwarded-for` value logged in
   a `REJECTED` line (or `Accepted request from IP`), to confirm how many
   trailing entries belong to platform proxies; set
   `MPESA_CALLBACK_TRUSTED_HOPS` to that count.
2. A hand-sent request with a forged leading `x-forwarded-for` entry, to
   confirm the platform appends the real peer.

## Rotating the list

1. Obtain the new ranges from Safaricom (Daraja portal / account manager);
   record the source and date in the change ticket.
2. Set the new value as the UNION of old and new ranges:
   `supabase secrets set MPESA_CALLBACK_ALLOWED_CIDRS="..." --project-ref <ref>`
   (owner-authorised production operation).
3. Secrets apply to new function instances; redeploy or wait for recycle, then
   watch logs for `Accepted request from IP` with a new-range address and no
   `REJECTED — unauthorized source IP` for Safaricom traffic.
4. After Safaricom confirms the old ranges are retired, remove them with the
   same command.
5. A 503 with `code: MPESA_ALLOWLIST_NOT_CONFIGURED` means the value is
   unusable; the log line names the first bad entry. Fix the value; do not
   deploy code.
6. Callbacks rejected while the list was wrong are NOT known to be retried by
   Safaricom (no repo source says so). Treat them as lost and reconcile affected
   pending payments manually against the Daraja transaction status query.

Test the value offline before setting it:
`bash scripts/test-edge-functions.sh supabase/functions/_shared/source-ip-allowlist_test.ts`.
