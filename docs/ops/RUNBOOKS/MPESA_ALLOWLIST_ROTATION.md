# M-Pesa callback allowlist: rotating the list

Clause: INV-SEC-036. Function: `supabase/functions/mpesa-webhook`. Response
table and the re-query behaviour: `docs/api/WEBHOOKS.md`.

The allowlist is defence in depth only, never authentication. The control that
decides a state change is the server-side Daraja STK Push Query. A wrong list
cannot credit a forged payment, but it can drop real callbacks.

## Settings

- `MPESA_CALLBACK_ALLOWED_CIDRS`: IPv4 CIDRs separated by commas or whitespace
  (a bare address means /32), e.g. `196.201.214.200, 196.201.212.0/24`. No
  default in source. Unset, empty, malformed, IPv6, `/0`, a union covering all
  IPv4, a non-canonical prefix (`/08`) or host bits set (`1.2.3.4/24`) answer
  503 `MPESA_ALLOWLIST_NOT_CONFIGURED` after the secret gate. Never fails open.
- `MPESA_CALLBACK_TRUSTED_HOPS`: optional integer 1..8 (default 1). Invalid
  answers the same 503.
- Client IP is read from `x-forwarded-for`: the entry HOPS from the right.
  Entries to the left are client-supplied and ignored. Supabase does not
  document this header as unforgeable, hence defence in depth only.

## Rotating

1. Get the new ranges from Safaricom (Daraja portal or account manager); record
   source and date in the change ticket.
2. Set the UNION of old and new ranges (owner-authorised production operation):
   `supabase secrets set MPESA_CALLBACK_ALLOWED_CIDRS="..." --project-ref <ref>`
3. Redeploy or wait for instance recycle. Watch logs for
   `Accepted request from IP` with a new-range address and no
   `REJECTED — unauthorized source IP` for Safaricom traffic.
4. Once Safaricom confirms the old ranges are retired, remove them the same way.
5. 503 `MPESA_ALLOWLIST_NOT_CONFIGURED`: the startup log line
   `<SETTING> invalid at startup: <reason>` names the setting
   (`MPESA_CALLBACK_ALLOWED_CIDRS` or `MPESA_CALLBACK_TRUSTED_HOPS`) and the
   reason. Fix the value; do not deploy code.
6. Callbacks rejected while the list was wrong are not known to be retried by
   Safaricom. Reconcile affected pending payments against the Daraja
   transaction status query.

Test a value offline first:
`bash scripts/test-edge-functions.sh supabase/functions/_shared/source-ip-allowlist_test.ts`.
