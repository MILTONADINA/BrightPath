# M-Pesa callback allowlist: configuration and rotation

Clause: INV-SEC-036. Function: `supabase/functions/mpesa-webhook`.

## What is configured

- `MPESA_CALLBACK_ALLOWED_CIDRS`: comma or whitespace separated IPv4 CIDRs
  (a bare address means /32). Example: `196.201.214.200, 196.201.212.0/24`.
- `MPESA_WEBHOOK_SECRET`: separate path/query secret, unchanged.
- No default exists in source. Unset, empty, any malformed entry, IPv6 entries,
  or a network address with host bits set (`1.2.3.4/24`) make the function
  refuse to start and answer 503 to every request. It never fails open.

## Which IP is checked

Only the `cf-connecting-ip` header. `x-forwarded-for` and `x-real-ip` are
ignored because a caller can send them. Rationale: the Supabase edge sits behind
Cloudflare, which sets `cf-connecting-ip` from the TCP peer and replaces any
client-supplied copy. UNVERIFIED in this repo: no Supabase doc was reachable
when this was written. Before first enabling, confirm with one real or sandbox
Daraja callback that the logged `Accepted request from IP` is a Safaricom
address, and that a hand-sent request carrying a forged `cf-connecting-ip` is
logged with your own IP instead.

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
5. A 503 `Source allowlist not configured` means the value is unusable; the log
   line names the first bad entry. Fix the value; do not deploy code.
6. Rejected genuine callbacks are retried by Safaricom; payments pending past
   the window are picked up by stale-payment reconciliation.

Test the value offline before setting it:
`bash scripts/test-edge-functions.sh supabase/functions/_shared/source-ip-allowlist_test.ts`.
