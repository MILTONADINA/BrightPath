# R100 Deferred Backlog (triaged)

Confirmed findings skipped by the fix wave. Triage: DONE=already fixed by CTO; FALSE_POSITIVE=not a defect; OWNER=needs migration/Stripe-config/distributed infra (owner-gated); CODE=code-fixable now.


## portal (12)

- `CODE` **Subscription revenue is bucketed by payment creation rather than settlement** — The portal contract exposes created_at but no settlement timestamp; correct bucketing requires a backend contr
- `CODE` **Assessment submission writes a state the HOD workflow cannot consume** — The backend rejects submitted while the HOD workflow consumes only submitted; fixing the contradictory state c
- `CODE` **Reachable portal card-payment flow never confirms its Stripe intent** — The response lacks a usable Stripe client secret and tenant publishable key, so the portal cannot safely confi
- `CODE` **Paid This Month is grouped by invoice issue date** — The backend returns an already-aggregated value grouped by issue date; the portal has no payment rows from whi
- `CODE` **Subscription revenue uses record creation instead of processing date** — Subscription payment responses omit the processing timestamp required for correct bucketing.
- `CODE` **Invoice delivery checkboxes have no effect** — The create DTO and handlers accept no delivery settings, and existing APIs cannot truthfully deliver every sel
- `CODE` **Tenant manager hides every tenant after row 15** — Removing the client slice would still silently omit tenants beyond the backend's hard 100-row cap; the API lac
- `CODE` **Security audit search and export only inspect the newest 100 rows** — The backend caps results at 500 and provides no cursor or server-side filter; client-only filtering or a large
- `CODE` **Student and parent fee histories stop at 100 invoices** — The backend hard-caps invoices at 100 with no cursor or aggregate contract, and payments are limited to those 
- `CODE` **Communication approval queue includes reviewed rows and can bury pending work** — The backend returns only the newest 100 rows across all statuses and exposes no status filter; client filterin
- `CODE` **Student statements cap line items at 100 while totals remain unbounded** — The statement endpoint hard-caps invoice and payment arrays without pagination while returning unbounded total
- `CODE` **Statement student selector silently stops at 2000 students** — The backend hard-caps the list at 2000 and exposes neither search nor pagination, so the portal cannot retriev

## flutter (17)

- `CODE` **Attendance concurrency is unprotected both online and offline** — Explicitly marked already fixed in CTO-owned attendance files.
- `CODE` **Lost grade-create responses can later overwrite corrected marks** — Explicitly marked already fixed in the CTO-owned grade save service.
- `CODE` **Clinic response-loss replay updates an already committed medical visit** — Explicitly marked already fixed in the CTO-owned clinic save service.
- `CODE` **Security-round response-loss replay rewrites a committed patrol** — Explicitly marked already fixed in the CTO-owned round save service.
- `CODE` **Committed clinic history disappears offline after queue completion** — Confirmed: both error paths return only queued creates. A correct fix requires a dedicated Drift table and DAO
- `CODE` **Security incident reporting is network-only despite being a field workflow** — Confirmed: the form directly awaits createIncident and only displays an error. Safe replay requires Flutter co
- `CODE` **Starting a new conversation is impossible offline** — Confirmed: recipients are an uncached GET and creation is a direct POST. A complete fix needs an idempotent ba
- `DONE` **Flutter retains a revoked identity after a refreshed request is rejected** — Explicitly marked already fixed in CTO-owned Flutter core files; user prohibited touching or redoing it.
- `DONE` **Online Flutter clinic visits lose clinician attribution** — Explicitly marked already fixed in the CTO-owned clinic save service.
- `DONE` **Daily-workflow fallbacks sample replacement identity after the network await** — Explicitly marked already fixed across CTO-owned save services.
- `DONE` **Reopening attendance offline can replace a newer queued mark with stale cache data** — Explicitly marked already fixed in CTO-owned attendance files.
- `DONE` **Attendance permanently omits students beyond the first 100** — Explicitly marked already fixed in the CTO-owned roster loader.
- `DONE` **Known absence of an attendance record is forgotten, blocking first offline marking** — Explicitly marked already fixed in CTO-owned attendance files.
- `DONE` **Out-of-order grade loads can save assessment A's marks under assessment B** — Explicitly marked already fixed in the CTO-owned grade notifier.
- `FALSE_POSITIVE` **Clean checkouts cannot build Android because Firebase configuration is absent** — Android configuration is outside the allowed apps/flutter/lib/** and apps/flutter/test/** scope.
- `OWNER` **The iOS target never bundles GoogleService-Info.plist** — iOS project configuration is outside the allowed apps/flutter/lib/** and apps/flutter/test/** scope.
- `OWNER` **Scene lifecycle bypasses the only retry for locked-device keychain migration** — The required iOS lifecycle changes are outside the allowed apps/flutter/lib/** and apps/flutter/test/** scope.

## edge (9)

- `CODE` **Failed asynchronous Stripe refunds are reported completed and never reconciled** — Confirmed, but durable provider refund IDs and subscription-refund lifecycle state require schema/backend chan
- `CODE` **Stripe disputes are acknowledged without changing financial state** — Confirmed, but payments have no disputed lifecycle state or operator workflow; safely implementing it requires
- `OWNER` **Stripe refund booking is non-atomic and a retry cannot repair a failed invoice reversal** — Confirmed, but atomic payment and invoice reversal requires a PostgreSQL RPC/migration; an edge-only compensat
- `OWNER` **Stripe refund bookkeeping can split payment and invoice ledgers** — Confirmed, but the two-ledger write needs a transactional database RPC/migration outside supabase/functions; e
- `OWNER` **Tenant-owned Stripe events cannot pass the single global webhook secret** — Confirmed, but tenant-secret routing requires Stripe endpoint configuration plus backend/settings architecture
- `OWNER` **Provisioning rollback can leave an unrecoverable auth identity** — Confirmed, but durable failed-auth cleanup requires a database-backed cleanup queue/migration; edge-only reord
- `OWNER` **Email OTP rate limits are bypassable with parallel requests** — Confirmed count-then-insert race; distributed atomic enforcement requires a PostgreSQL RPC/migration, not a pr
- `OWNER` **SMS settings can test green while no configured provider can send** — Confirmed, but the settings schema cannot persist all required provider credentials or routing; resolution spa
- `OWNER` **Messaging quotas are not enforced server-side** — Confirmed, but correct enforcement requires an atomic reserve/release quota RPC or migration; checking after p

## backend (5)

- `CODE` **Dangerous-Git hook can be bypassed with environment-defined aliases** — Outside the authorized backend/src/** scope; cited files are under .claude/hooks/**.
- `CODE` **Mandatory-MFA recovery signal is destroyed on the wire** — Outside the authorized backend/src/** scope; cited files are under packages/shared/**.
- `CODE` **Shared transport retries non-idempotent paid SMS mutations** — Outside the authorized backend/src/** scope; cited files are under packages/shared/**.
- `OWNER` **Subscription settlement marks an underpaid invoice paid after any pending capture** — Outside the authorized backend/src/** scope; cited change belongs under supabase/migrations/**.
- `OWNER` **Tagged split-APK build expects an x86_64 artifact Gradle cannot emit** — Outside the authorized backend/src/** scope; cited file is under .github/workflows/**.

---
**Totals:** {'OWNER': 11, 'CODE': 24, 'DONE': 7, 'FALSE_POSITIVE': 1}
