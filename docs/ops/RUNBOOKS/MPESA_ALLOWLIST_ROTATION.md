# M-Pesa callback allowlist: configuration and rotation

Clause: INV-SEC-036. Function: `supabase/functions/mpesa-webhook`.

## What is configured

- `MPESA_CALLBACK_ALLOWED_CIDRS`: comma or whitespace separated IPv4 CIDRs
  (a bare address means /32). Example: `196.201.214.200, 196.201.212.0/24`.
- `MPESA_WEBHOOK_SECRET`: separate path/query secret, unchanged.
- No default exists in source. Unset, empty, any malformed entry, IPv6 entries,
  `/0` ranges, or a network address with host bits set (`1.2.3.4/24`) make every
  request answer 503 with body code `MPESA_ALLOWLIST_NOT_CONFIGURED`. At startup
  the function logs the reason and keeps serving (so it can answer 503); it
  never fails open.
- This 503 differs from the containment 503 `EDGE_RELEASE_AUTHORITY_UNAVAILABLE`
  (see `docs/runbooks/mpesa-failures.md`): check the body `code`.

## Which IP is checked

Only the `cf-connecting-ip` header. `x-forwarded-for` and `x-real-ip` are
ignored because a caller can send them.

Evidence status (2026-10-19):
- Cloudflare documents `CF-Connecting-IP` as the client IP connecting to
  Cloudflare's edge: https://developers.cloudflare.com/fundamentals/reference/http-headers/
  (read 2026-10-19).
- NOT established: that Supabase hosted Edge Functions are fronted by
  Cloudflare, that this header is always present, or that a client-sent copy is
  overwritten. The Supabase Functions pages checked on 2026-10-19
  (architecture, limits, troubleshooting) do not state it.
- If the header is absent every genuine callback gets 403; if it is forgeable
  only the IP layer is bypassed (the path secret and claim/idempotency still
  apply).

Before first enabling, capture evidence and attach it to the change ticket:
1. A sandbox or real Daraja callback whose logged `Accepted request from IP` is
   a Safaricom address.
2. A hand-sent request carrying a forged `cf-connecting-ip` that is logged with
   your own IP instead. If the forged value survives, STOP: treat the IP layer
   as absent and rely on the Supabase network restriction (owner decision).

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
