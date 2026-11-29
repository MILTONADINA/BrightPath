# Preflight G3 fix queue (2026-11-29)

Base `eedea50da1`. Source: `preflight-v1-rows-20261129.json` (rows run elsewhere). No row reached MET: every remaining gap needs staging, a browser, an owner/counsel signature or a product decision. One row got a code fix.

| Row | Old | Built or proven | Check now | New |
|---|---|---|---|---|
| G3.1 | PARTIAL | Nothing. `persistSession: true` is in the generated `apps/portal/src/integrations/supabase/client.ts` (hand-edit forbidden); ingress negatives need a running artifact. | not re-run | PARTIAL. CTO: production-mode sign-in/refresh/logout/MFA and cookie/CSRF/mixed-credential negatives on staging; remove browser token persistence through the generator. |
| G3.2 | PARTIAL | Nothing. Remaining gap is enrolled-factor rehearsal receipts at the provider. | not re-run | PARTIAL (staging). |
| G3.3 | PARTIAL | Nothing. Needs per-operation positive/negative and revocation-between-requests scenarios for every enabled operation plus the gate [28] canonical receipt (runner needs docker, forbidden here). | not re-run | PARTIAL. |
| G3.4 | PARTIAL | Nothing. Needs a real-PostgreSQL non-bypass-role RLS run (shared Supabase stack; not started) and gate [8] on a quiet host. | not re-run | PARTIAL. |
| G3.5 | PARTIAL | `ReleasePreGateThrottlerGuard` keyed raw `req.ip`; it now keys `normalizeIp(req.ip)` (IPv6 /64, IPv4-mapped to IPv4), as `AppThrottlerGuard` already does. Spec `release-pregate-shared-nat.spec.ts`. Test-first: 2 of 3 failed on the old key. Mutation (old key restored) fails 2 of 3; restored passes 3 of 3. | see below | PARTIAL. Still open: anonymous ceremony routes keep `CEREMONY_THROTTLE` 10/60 s per address, and the pre-gate runs before BFF intake so it cannot know the principal; real-PostgreSQL concurrency of the stores; `ABUSE_BUDGET_CONFIG approved: false`. |
| G3.6 | PARTIAL | Nothing. Parser-differential needs an HTML parser the backend does not depend on (jsdom/parse5 are portal/transitive only); adding one changes the lockfile. | not re-run | PARTIAL. See question. |
| G3.9 | NOT_MET | Nothing. Counsel/owner signatures are not a worker action. | not re-run | NOT_MET. |

Invariant: G3.5 is SECURITY_SPEC 1.2 (shared-NAT-safe abuse controls); no PLATFORM_INVARIANTS clause id was verified or added (NEW-CLAUSE text: any per-address budget must normalize the address the same way as the generic tier).
Wire-shape changes: none.
Reading (e): additive only, fail closed, server-derived keys.

## Open questions
1. G3.5 ceremony routes: raise the per-address `CEREMONY_THROTTLE` and rely on the per-account durable budgets (cheap, loosens an anonymous bound), or key on a hash of the submitted account identifier (per-account), or measure first (LB-33/LB-34).
2. G3.6: add `parse5` as a backend devDependency for a parser-differential spec (lockfile change), or record a review receipt and decide that V1 rich text is limited to the messages allowlist.
