# Supabase Edge Functions — no-profile containment notice

> **Status:** Supersedes the former “successfully deployed / active / ready for
> testing” instructions. No production release profile is approved, ADR-007 is
> Proposed, and Edge runtime-envelope evidence is `OPEN`.

Every current `supabase/functions/*/index.ts` entrypoint imports
`../_shared/release-contained-serve.ts`. In checked-in source, that outer
boundary returns `503 EDGE_RELEASE_AUTHORITY_UNAVAILABLE` for an absent,
malformed or hosted `SUPABASE_URL` before the function can run CORS,
authentication, body parsing, database access or provider work. Only literal
loopback Supabase URLs are admitted for local development/test. There is no
production enable flag.

This is containment, not ADR-007 implementation or operation activation. It is
also `FIXED_NOT_LIVE`: source and local tests do not change the functions already
deployed in Supabase. `docs/OWNER_ACTIONS.md` is the authoritative measured
deployment ledger and records a live/source inventory mismatch that must be
reconciled, including deletion or disablement of any orphan deployed function.

Until that ledger contains exact redeployment/orphan-removal receipts:

- do not call a hosted Edge function to test a product, auth, health, delivery,
  report, payment or webhook workflow;
- do not configure provider credentials or callback URLs as a substitute for
  release authority;
- do not treat a successful deploy, `ACTIVE` provider label, HTTP response, or
  local test as evidence that a production operation is approved; and
- do not replay real provider callbacks for verification.

The only authorized deployment outcome in the no-profile state is the reviewed
containment artifact itself. Future business activation requires the accepted
ADR-007 envelope, an owner-approved profile and the complete evidence chain; it
must replace this temporary all-hosted-deny boundary deliberately.
