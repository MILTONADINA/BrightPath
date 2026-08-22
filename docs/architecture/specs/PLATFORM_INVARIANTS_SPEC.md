# BrightPath: Platform Invariants Specification

> The normative, clause-addressable rules the audit loop enforces.
> Status: **Active — this is the loop's source of truth, not a summary of it.**
> Enforced by: `scripts/check-spec-traceability.mjs` (gate `[41]`)
> Related: [SECURITY_SPEC.md](SECURITY_SPEC.md) · [API_DESIGN_SPEC.md](API_DESIGN_SPEC.md) · [UX_SPEC.md](UX_SPEC.md) · [../../../CLAUDE.md](../../../CLAUDE.md)

---

## Why this file exists

For 119 rounds the audit loop worked defect-first: find a bug, fix it, write a
regression test, move on. That found a great deal, but it has three failure
modes this document exists to close.

1. **A fix with no rule behind it fixes an instance, not a class.** Round after
   round re-found the same shape in a new file, because nothing wrote the shape
   down in a form the next round could search for.
2. **A gate with no rule behind it cannot be reviewed.** Forty-two gates
   accumulated as a pile of individually sensible checks. Nothing said which
   guarantee each one exists to protect, so nobody could tell a weakened gate
   from an intentionally narrowed one.
3. **A rule with no gate behind it is a good intention.** The invariants in
   CLAUDE.md are correct and were still violated dozens of times, because
   prose in a rules file is not a check.

Spec-driven development closes the loop in both directions: **no fix without a
clause, no gate without a clause, and every clause states what enforces it or
admits that nothing does.**

---

## How the loop uses this spec

Every round runs `DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD`.
`CLASSIFY` and `SPECIFY` are the spec-driven additions.

**DETECT** — unchanged. Angles sweep the monorepo and produce candidate
findings with quoted code, quoted reachability, and a concrete failure.

**CLASSIFY** — every verified finding MUST name the clause it violates.
A finding that matches no clause is not thereby invalid; it is a **spec gap**,
and it is recorded as `NEW-CLAUSE` with a proposed normative statement.

**SPECIFY** — a `NEW-CLAUSE` finding gets its clause written into this file
**before or in the same commit as** its fix, never after. The clause states the
general shape, not the instance. If the general shape is mechanically
checkable, the round writes the check too and the clause cites it; if it is
not, the clause says `UNENFORCED` and the debt is visible and counted.

**FIX** — the fix satisfies the *clause*, not merely the reported instance.
When a clause is added, the round MUST also sweep for the clause's other
violations, because the reason the clause exists is that one instance was
found and the rest were not.

**VERIFY** — the regression test is mutation-proven: revert the fix, watch the
new test fail, restore, watch it pass. That mutation IS the conformance proof
for the clause, and the clause cites the test.

**RECORD** — the round entry in `scripts/masterpiece/state.json` carries a
`spec_clauses` list (clause id per finding) and `spec_clauses_added`.

### Rules of the spec itself

- A clause is **normative**: it says MUST or MUST NOT, about a general shape.
- A clause is **stable**: ids are never renumbered or reused. A retired clause
  is marked `SUPERSEDED BY <id>`, never deleted — the loop's history refers to it.
- A clause is **falsifiable**: it names the observation that would prove a
  violation.
- `Enforced by:` is a promise the traceability gate checks. It resolves to a
  gate number that exists in `scripts/ci-local-gates.sh`, a file path that
  exists on disk, or the literal `UNENFORCED`.
- **Weakening a check requires editing its clause.** That is the point: a
  narrowed gate becomes a visible change to a normative statement rather than a
  quiet edit to a shell script.

---

## Clause index

| Domain | Prefix | Subject |
|---|---|---|
| Truth | `INV-TRUTH` | what the product shows a user must be true |
| Money | `INV-MONEY` | amounts, currencies, provider units |
| Time | `INV-TIME` | calendar days, instants, timezones |
| Tenancy | `INV-TENANCY` | tenant and organization isolation |
| Authorization | `INV-AUTHZ` | who may do what |
| Contract | `INV-CONTRACT` | agreement between two surfaces |
| Concurrency | `INV-CONC` | two writers, one truth |
| Structure | `INV-STRUCT` | the shape of the codebase itself |
| Security | `INV-SEC` | secrets, headers, guards |
| Verification | `INV-VERIFY` | the integrity of the checks themselves |

---

## INV-TRUTH — what the product shows a user must be true

### INV-TRUTH-001 — An error MUST NOT be rendered as data
**Applies to:** backend, portal, flutter, edge
**Normative:** A failed read MUST NOT be presented as a genuine empty result, a
zero, or any other legitimate-looking value. An error state MUST be visually and
structurally distinct from a genuine empty state.
**Falsified by:** a catch that returns `[]`/`0`/`null` into a render path; a
query whose `error` is never read; a 200 response emitted from a failure branch.
**Why:** the highest-frequency defect class in the loop's history — seen 29+
times. A parent was told their child had no department, a student was shown
"Attendance Rate 0%", and an operator was shown an empty support queue, all
during outages.
**Enforced by:** `UNENFORCED` — detection only. Mechanising this is an open
problem; the shape is a *rendering* decision, not a syntactic one.

### INV-TRUTH-002 — A displayed figure MUST be derived from the viewer's data
**Applies to:** portal, flutter
**Normative:** A number, label, or status shown to a user MUST be computed from
that tenant's data. A hardcoded constant MUST NOT stand in for a measurement,
and a placeholder MUST be visibly a placeholder (an em dash, "coming soon"),
never a plausible value.
**Falsified by:** a literal in a stat card; a fallback that substitutes a
plausible default for an absent measurement.
**Why:** "Periods: 8" on an empty timetable, "Avg. Progress 0%", a hardcoded
faculty name, "Programs: 0", and a transport tile that always printed KES 0.
**Enforced by:** `UNENFORCED` — detection only.

### INV-TRUTH-003 — A user-visible control MUST have a real effect
**Applies to:** portal, flutter
**Normative:** Every interactive control MUST be traceable to an effect. A
control with no effect MUST be removed or disabled with a stated reason, never
left looking operable.
**Falsified by:** state captured by a control and read by nothing.
**Why:** an inert registrar search box, a platform revenue range selector that
filtered nothing, an attendance Undo with an empty callback.
**Enforced by:** `UNENFORCED` — detection only.

### INV-TRUTH-004 — A capped response MUST NOT be read as complete
**Applies to:** backend, portal, flutter, edge
**Normative:** A server-side cap (`take`, `limit`, a page size) MUST NOT be
treated as authoritative emptiness or totality. Completeness MUST be explicit —
`meta.hasMore`, `meta.total`, or a cursor the caller follows to exhaustion.
**Falsified by:** a `.limit(N)` whose result is then summed, counted, or
diffed as if it were the whole set.
**Why:** seen 7+ times; most recently report queries truncating at 500 rows and
Flutter grade histories silently stopping after page one.
**Enforced by:** `scripts/ci-local-gates.sh` gate `[5]` (unbounded Prisma reads,
with a documented marker for the cases where completeness is required)

### INV-TRUTH-005 — A placeholder MUST NOT become persisted state
**Applies to:** portal, flutter
**Normative:** Seed, sample or example rows rendered when a store is empty MUST
be visibly non-persistent and MUST NOT be written back on the first save. A
screen that hydrates its editor with invented rows and then persists the whole
editor state has manufactured records the operator never authored.
**Falsified by:** a component whose empty-state fallback is a literal array, and
whose save path writes the current state rather than the user's edits.
**Why:** R120 — the platform Environment Variables page displayed four invented
variables when the store was empty and persisted them on the first edit; the
Email Templates manager did the same with four templates.
**Enforced by:** `UNENFORCED` — detection only.

### INV-TRUTH-006 — A completeness fix MUST NOT become an unbounded materialisation
**Applies to:** backend, portal, flutter, edge
**Normative:** Where a capped read is replaced to satisfy INV-TRUTH-004, the
replacement MUST either aggregate inside the database (groupBy/count/sum/raw
GROUP BY) or carry an explicit ceiling on the rows materialised that the request
cannot exceed — and exceeding that ceiling MUST be reported as an error, never
silently truncated. An exhaustive pager whose total is a function of a
caller-supplied range or of tenant size, with no ceiling and no streaming, trades
a wrong answer for an outage.
**Falsified by:** a `for(;;)` cursor loop accumulating rows into memory with no
ceiling, reachable from a caller-widened range.
**Why:** R121 — R120's own INV-TRUTH-004 sweep replaced attendance-trends' 10,000
row cap with an unbounded pager on a 365-day tenant-wide read with a nested
include. The convention already existed: `EXPORT_MAX_ROWS` errors rather than
truncating.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-MONEY — amounts, currencies, provider units

### INV-MONEY-001 — Money MUST be rendered with the currency it is in
**Applies to:** portal, flutter
**Normative:** A money figure MUST be formatted with a currency resolved from
the data. A default denomination parameter MUST NOT supply it.
**Falsified by:** a formatter called with an amount and no currency.
**Why:** `formatCurrency(amount, currency = "KES")` mislabelled every non-KES
tenant, and the failure is invisible on a KES tenant — so it survived review.
**Enforced by:** `scripts/check-portal-money-currency.mjs` (gate `[39]`)

### INV-MONEY-002 — Decimal money MUST NOT be arithmetic'd as a float
**Applies to:** backend, portal, flutter, edge
**Normative:** `@db.Decimal` columns serialise to JSON **strings**. They MUST be
parsed with an exact representation (integer minor units) before arithmetic, and
MUST NOT be `+`-concatenated, `parseFloat`-ed, or summed as IEEE doubles.
**Falsified by:** `amount: number` on a Decimal-backed field; `parseFloat` on a
money field; `double` accumulation of ledger values.
**Why:** the Flutter invoice ledger lost cents through `double`; string
concatenation has produced totals like `"100200"` for 100 + 200.
**Enforced by:** `.claude/semgrep/brightpath-invariants.yml` via gate `[8]`,
with the patterns themselves proven by `scripts/check-semgrep-money-patterns.mjs`
(gate `[38]`)

### INV-MONEY-003 — A cross-currency aggregate MUST NOT be shown as one amount
**Applies to:** backend, portal, flutter
**Normative:** `invoices.currency` and `payments.currency` are per **row**. A
total spanning rows MUST either be scoped to one currency, or reported per
currency, or rendered as "Mixed currencies". It MUST NOT be stamped with any
single denomination.
**Falsified by:** a `SUM` over a money column with no currency predicate whose
result is then formatted with a currency.
**Why:** KES 300,000 + USD 10,000 was shown as "KSh 310,000".
**Enforced by:** `UNENFORCED` — partially covered by INV-MONEY-001's gate,
which catches the rendering half but not the aggregation half.

### INV-MONEY-004 — Provider unit rules apply to the provider amount only
**Applies to:** backend, flutter, edge
**Normative:** A payment provider's minor-unit rule (Daraja takes whole KES;
Stripe treats KES/TZS as ordinary two-decimal currencies) constrains the amount
sent to or received from **that provider**. It MUST NOT be applied to invoice or
ledger values, and a fractional amount MUST be rejected rather than rounded.
**Falsified by:** `Math.round(amount)` on a value bound for a provider; a
provider's unit rule applied to `total_amount`/`amount_paid`.
**Why:** M-Pesa rounded fractional KES and charged an amount the Decimal invoice
never stated; the Flutter client applied the whole-KES rule to ledger balances
and left completed payments stuck pending.
**Enforced by:** `UNENFORCED` — detection only.

### INV-MONEY-005 — A statutory rate MUST come from the payer's configuration
**Applies to:** backend, edge
**Normative:** A tax, levy or statutory rate applied to a money amount MUST be
resolved from the payer's stored configuration. An absent, unreadable or
never-configured tax configuration MUST resolve to NO tax (disabled, rate 0). It
MUST NOT fall back to a jurisdiction-specific default.
**Falsified by:** a hardcoded percentage used when a tenant's tax row is missing.
**Why:** R121 — subscription invoices applied a hardcoded 16% Kenyan VAT to any
tenant that had never configured tax, on a platform serving 54 countries. A
default rate does not merely compute the wrong total; it stamps an invoice line
asserting a tax the payer never configured and may not owe.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-TIME — calendar days, instants, timezones

### INV-TIME-001 — A calendar day MUST come from the tenant's timezone
**Applies to:** backend, portal, flutter, edge
**Normative:** A school day, due day, or reporting day MUST be derived from the
tenant's configured IANA timezone. It MUST NOT come from UTC, from the server's
zone, or from the device's zone.
**Falsified by:** `new Date().toISOString().slice(0, 10)`; `new Date(x) < new Date()`
used to decide whether a `@db.Date` has passed.
**Why:** invoices due *today* were labelled "Overdue" from 00:00 UTC — the whole
working day in Nairobi; attendance marks were rejected as "future" and dropped
rather than queued; a travelling teacher would overwrite the adjacent day.
**Enforced by:** `UNENFORCED` — detection only. The tenant-day helpers
(`apps/portal/src/lib/date/tenant-day.ts`, `apps/flutter/lib/core/time/tenant_clock.dart`,
`backend/src/common/tenant-timezone.util.ts`) exist to be used, but nothing
forces their use.

### INV-TIME-002 — A date claim MUST be checked against the correct model
**Applies to:** every surface, and every audit finding
**Normative:** Before any date or money fix, the column's actual type
(`@db.Date` vs `@db.Timestamptz`, `@db.Decimal` vs `Int`) MUST be verified in
`backend/prisma/schema.prisma` **on the model in question** and against the
applied DDL, not on a same-named column of another model.
**Falsified by:** a fix or a finding citing a schema line from the wrong model.
**Why:** round 52 shipped two false-positive regressions from exactly this.
**Enforced by:** `.claude/agents/prisma-schema-verifier.md`

### INV-TIME-003 — A calendar day spanning a read-modify-write MUST be resolved once
**Applies to:** portal, flutter, backend
**Normative:** When a flow reads data for a day, lets the user edit it, and then
writes it back, the day MUST be resolved ONCE and carried through the write. Each
end MUST NOT recompute "today" independently.
**Falsified by:** a loader that reads `today` and a saver that reads `today`
again, with no day travelling between them.
**Why:** R120 — the Flutter attendance screen resolves the tenant day when it
loads the roster and resolves it AGAIN when it saves. A teacher editing at 23:59
tenant time who saves after midnight posts day D's unchanged roster under D+1,
creating or overwriting tomorrow's attendance. Getting the timezone right
(INV-TIME-001) does not make two separate reads agree.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-TENANCY — tenant and organization isolation

### INV-TENANCY-001 — Every backend query MUST carry an explicit tenant_id
**Applies to:** backend
**Normative:** The backend Prisma client connects as `service_role` and
**bypasses RLS**. An explicit `tenant_id` in every `WHERE` is therefore the only
tenant isolation on that path, and it MUST be present on every read and write of
a tenant-scoped table.
**Falsified by:** a Prisma call on a tenant-scoped model with no `tenant_id` in
its filter.
**Why:** RLS is not a backstop here; there is nothing beneath the query.
**Enforced by:** `.claude/semgrep/brightpath-invariants.yml` via gate `[8]`

### INV-TENANCY-002 — Organization scope is not tenant scope
**Applies to:** backend, edge
**Normative:** `user_roles` rows are **school**-scoped and a tenant holds many
schools. A capability and the organization it applies to MUST come from the
**same role row**. A role row for school A MUST NOT authorize an action on
school B, and a role row with `organization_id IS NULL` is the only tenant-wide
grant.
**Falsified by:** a role query selecting `role` without `organization_id`,
followed by a check that only compares `tenant_id`.
**Why:** a school-A principal could download every school-B student's
submissions, and a school-A finance role could reach school B's billing.
**Enforced by:** `UNENFORCED` — detection only.

### INV-TENANCY-003 — A school-scoped label MUST be a school-scoped figure
**Applies to:** backend, portal, flutter
**Normative:** A figure a surface labels with a school or organization scope MUST
be filtered by that `organization_id`. On a tenant that can hold more than one
organization, `tenant_id` alone MUST NOT stand in for school scope. A scope
argument accepted by a client API function MUST be transmitted to the server or
removed from the signature.
**Falsified by:** a `schoolId` parameter accepted and never sent; a query filtered
only by `tenant_id` behind a "school-wide" label.
**Why:** R121 — "school-wide" attendance stats and trends were computed
tenant-wide and the `schoolId` argument was silently dropped, so a two-school
tenant saw the other school's attendance in its own figure.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-AUTHZ — who may do what

### INV-AUTHZ-001 — A role LEVEL is a ranking, never a capability
**Applies to:** backend, portal, flutter, edge
**Normative:** `getRoleLevel(role) <= N` answers "is this person senior
enough", which is not the same question as "may this person read this record".
Rank comparisons that WIDEN access (`rank <= N`) are banned outside the
invitation and impersonation ceilings. Rank comparisons that NARROW access
(`rank >= 80`, meaning "this is an end user, therefore restrict") are permitted.
Every rank call site MUST be declared with a written reason.
**Falsified by:** an undeclared rank call site, or any `rank <= N` outside the
allowlisted ceilings.
**Why:** three edge functions gated a child's academic record on the invitation
ceiling, which admits bursar, finance, exam_officer, professor, platform_admin
and vendor. Fixed in three separate rounds because each pass covered only the
reported instances.
**Enforced by:** `scripts/check-role-rank-gates.mjs` (gate `[37]`)

### INV-AUTHZ-002 — Every assignable role MUST be reachable
**Applies to:** backend
**Normative:** For every role the product can assign, at least one controller
MUST grant it, and its core workflow MUST be reachable. A role that can be
assigned but is allowlisted nowhere gives the user a 403 on the very workflow
the role exists for.
**Falsified by:** a canonical assignable role appearing in no `@Roles(...)`.
**Why:** `university_bursar` was inert across 29 controllers; `instructor` could
not reach the TVET dashboard.
**Enforced by:** `UNENFORCED` — detection only.

### INV-AUTHZ-003 — A GRANT outranks an RLS policy
**Applies to:** supabase migrations
**Normative:** An RLS policy is only as strong as the GRANT beneath it.
`tenant_id = get_user_tenant_id()` is **not** a role gate: with write granted to
`authenticated`, any signed-in user can write any table in their own tenant via
PostgREST and bypass all backend RBAC. GRANTs MUST be read before policies.
**Falsified by:** a table-level write grant to `authenticated` whose only policy
is a tenant predicate.
**Why:** a revocation covered three tables and only for `anon`; the identical
grant stayed open for `authenticated` across ~178 tables.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-CONTRACT — agreement between two surfaces

### INV-CONTRACT-001 — The OpenAPI document MUST match the controllers
**Applies to:** backend
**Normative:** Any change to a controller or DTO MUST be accompanied by a
regenerated `backend/openapi.json`, and the committed document MUST match a
deterministic fresh export exactly.
**Enforced by:** gates `[25]` and `[26]`

### INV-CONTRACT-002 — The Dart SDK MUST match the OpenAPI slice
**Applies to:** packages/dart-sdk
**Normative:** The generated mobile SDK MUST match the canonical OpenAPI slice
under the pinned generator version.
**Enforced by:** `scripts/mobile-dart-sdk.sh` (gate `[27]`)

### INV-CONTRACT-003 — The vendored applied DDL MUST match the migrations
**Applies to:** backend/prisma
**Normative:** `backend/prisma/applied-ddl.sql` is the live contract inside the
backend-only verification mount and MUST stay current with `supabase/migrations`.
**Enforced by:** gate `[31]`

### INV-CONTRACT-004 — A client MUST decode the shape the server sends
**Applies to:** portal, flutter
**Normative:** A client MUST decode the envelope the server actually emits —
including the global response interceptor's `{ success, data }` wrapper — and
MUST NOT infer a shape from a local type that nothing validates. A shape the
server never sends MUST be rejected, not silently coerced.
**Falsified by:** reading `.length` on a paginated envelope; a field read from a
response that no server code writes.
**Why:** teacher analytics read a cursor envelope as an array and showed 0% for
every class with NaN in the total; the parent grade page read a `grade` field
that exists on no table.
**Enforced by:** `UNENFORCED` — the portal typecheck ratchet (gate `[9]`)
narrows this but does not close it, because the local types are themselves
unvalidated.

### INV-CONTRACT-005 — The shared package MUST be the portal's API surface
**Applies to:** packages/shared, apps/portal
**Normative:** The portal MUST construct authenticated API access and RBAC
through `@brightpath/shared`, and that package MUST typecheck.
**Enforced by:** gate `[23]`

### INV-CONTRACT-006 — A rule MUST be implemented once, not per surface
**Applies to:** every surface
**Normative:** Where the backend is authoritative for a rule (grading ladders,
role hierarchies, soft-delete semantics, date bounds), a client MUST consume
that rule rather than re-implement it. A client that must letter, rank or filter
locally MUST read the server's own definition.
**Falsified by:** a hardcoded ladder, hierarchy or threshold in client code that
the backend also defines.
**Why:** the parent and student grade pages each carried a private 12-band
ladder no school configured, contradicting the letter stored on the very marks
they displayed; the Flutter app read the grading-scale *editor* row while the
server stamped letters from a different row.
**Enforced by:** `UNENFORCED` — detection only.

### INV-CONTRACT-007 — A validation bound MUST match the column it writes
**Applies to:** backend
**Normative:** A DTO's `@Max`, `@MaxLength` or regex bound MUST be no wider than
the database column it ultimately writes. A value that passes validation and then
overflows the column turns a 400 the caller could act on into a 500 it cannot.
**Falsified by:** a bound wider than its column's precision, scale or length; a
regex that bounds the decimal places of a number but not its integer part.
**Why:** seen three times in two rounds — `max_points` allowed 1,000,000 into
`DECIMAL(6,2)`; a grade band up to 20 characters went into `VARCHAR(5)` and
aborted the whole SERIALIZABLE upsert with a bare 400; and an FX rate regex
bounded the decimals but not the integer part of `DECIMAL(10,6)`.
**Enforced by:** `scripts/check-dto-column-bounds.mjs` (gate `[42]`)

### INV-CONTRACT-008 — Code MUST NOT depend on an unapplied migration
**Applies to:** backend, supabase/functions
**Normative:** A table, column or database function a shipped code path calls
MUST exist in the APPLIED schema — `backend/prisma/migrations/0_baseline/migration.sql`
plus `backend/prisma/applied-ddl.sql`. `supabase/migrations/` contains migrations
that are NOT yet applied to production; a code path that needs one of them is
broken in production the moment it deploys, however correct it looks in review.
**Falsified by:** an `.rpc('name')` or a table reference resolving only in a
migration dated after the applied-DDL cutoff.
**Why:** R120 — five settlement RPCs (`settle_mobile_money_fee_payment`,
`settle_mobile_money_subscription_payment`, `reserve_stripe_subscription_collection`,
`reconcile_stripe_subscription_payment`, `apply_stripe_financial_effect`) are
called by the M-Pesa, Airtel, MTN and Stripe handlers and exist only in
migrations after the cutoff. A captured payment gets function-not-found, the
invoice stays uncredited, and the provider retries forever.
**Enforced by:** `scripts/check-applied-schema-deps.mjs` (gate `[43]`)

### INV-CONTRACT-009 — Published query filters MUST survive runtime validation
**Applies to:** backend
**Normative:** Every query parameter a controller and OpenAPI document accept
MUST be declared on the single validated DTO bound to the complete query object.
With `forbidNonWhitelisted` enabled, pagination and filters MUST NOT be split
between a keyless `@Query()` DTO and sibling named `@Query('key')` parameters,
because each binding sees the whole Express query object and rejects the other
binding's keys. Documented keys MUST reach the handler; genuinely unknown keys
MUST still be rejected.
**Falsified by:** a request using an OpenAPI-advertised filter returns
`property <filter> should not exist` before the handler runs.
**Why:** R121 — four list endpoints advertised filters that their own global
validation pipe rejected, including the enrollment filters required by bulk
report-card generation.
**Enforced by:** `backend/src/common/controller-contract-invariants.spec.ts`;
behavioral proofs in
`backend/src/enrollments/enrollments-query-validation.spec.ts` and
`backend/src/finance/list-filter-validation.spec.ts`

### INV-CONTRACT-010 — A literal route MUST outrank a matching parameter route
**Applies to:** backend
**Normative:** Within the effective Nest/Express registration order, a literal
route MUST be registered before a same-method parameter route that can match the
literal segment, unless the parameter route is constrained so it cannot match.
The production module order MUST be exercised through HTTP route resolution,
not inferred from an isolated controller test.
**Falsified by:** a documented literal path reaches `@Get(':id')` and is rejected
by its parameter pipe instead of reaching the literal handler.
**Why:** R121 — `GET /students/child-consent-policy` was permanently captured by
`GET /students/:id`, making a writable policy unreadable over HTTP.
**Enforced by:** `backend/src/common/controller-contract-invariants.spec.ts`;
behavioral proof in
`backend/src/students/students-route-order.spec.ts`

---

## INV-CONC — two writers, one truth

### INV-CONC-001 — Only the database may serialize
**Applies to:** backend, edge
**Normative:** Where two concurrent requests could both read, both decide and
both write, correctness MUST come from the database — a unique index, a
compare-and-set `UPDATE`, or a serializable transaction. An application-level
check-then-act MUST NOT be relied on, and adding a second application-level
check does not fix the first.
**Falsified by:** a read, a branch on its result, and a write, with no DB-level
arbiter between them.
**Why:** seen 15+ times.
**Enforced by:** `UNENFORCED` — detection only.

### INV-CONC-002 — An idempotency marker MUST precede the effect it guards
**Applies to:** backend, edge
**Normative:** A dedup or idempotency record MUST be durable **before** the
effect it protects, so a retry cannot repeat the effect. An effect whose audit
or tracking record fails to persist MUST NOT be acknowledged as successful to a
retrying caller.
**Falsified by:** a marker written after a send/charge; a 200 returned after a
tracking write failed.
**Why:** M-Pesa acknowledged captured payments whose anomaly record was lost, so
the provider stopped retrying and the record was gone.
**Enforced by:** `UNENFORCED` — detection only.

### INV-CONC-003 — supabase-js resolves with an error; it never throws
**Applies to:** EVERY surface that uses supabase-js — `supabase/functions`,
`backend/src`, and the clients. R121 widened this from edge-only: a backend
storage rollback typed its delete as `Promise<unknown>`, so the orphaned object
was silently kept and the warn branch was unreachable. A `try/catch` around a
supabase-js call is not error handling, and a log line reachable only by a thrown
exception is not an operator alert.
**Normative:** Every `.insert()/.update()/.upsert()/.delete()/.rpc()` whose loss
would leave money, auth, entitlement or notification state inconsistent MUST
check `{ error }`. A `SELECT` whose error is unchecked and whose null data is
then read as "no rows" is the same defect.
**Falsified by:** a supabase-js call whose `error` is never destructured or read.
**Why:** a `try/catch` around supabase-js catches nothing, so the surrounding
code reads a failure as a confident, wrong fact.
**Enforced by:** gate `[12]` runs the Deno suite that covers these paths, but
the invariant itself is `UNENFORCED` syntactically.

### INV-CONC-004 — A write MUST delete only the child rows its request addresses
**Applies to:** backend
**Normative:** A write that replaces a child set MUST delete only the rows the
caller's request actually addresses. A partial update MUST NOT erase authored
child rows the request never mentioned, and MUST NOT overwrite surviving child
attributes with hardcoded defaults. Where a parent's DELETE path refuses because
a child set is unrecoverable, no UPDATE path on that parent may erase that set
unguarded. A genuinely one-to-one relation MUST be enforced by a database unique
index (INV-CONC-001), not an application-side delete-all.
**Falsified by:** a `deleteMany` keyed only on the parent, followed by a `create`
of a single row with literal defaults.
**Why:** R121 — editing a course deleted every `program_courses` link for it and
recreated ONE, hardcoded to year_level 1 / semester 1, destroying authored
curriculum placement across every programme that used the course.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-STRUCT — the shape of the codebase itself

### INV-STRUCT-001 — Source files MUST stay under their surface's cap
**Applies to:** backend, portal, flutter
**Normative:** Backend `*.service.ts` ≤ 200 lines, `*.controller.ts` ≤ 150,
`apps/portal/src/**` ≤ 300, `apps/flutter/lib/**` ≤ 200. Over the cap, extract to
a helper file rather than compressing the code. **A cap MUST NOT be satisfied by
a change that alters dispatch semantics** — see INV-STRUCT-006.
**Enforced by:** gates `[1]`, `[2]`, `[3]`, `[4]`

### INV-STRUCT-002 — The backend MUST compile, not merely transpile
**Applies to:** backend
**Normative:** `ts-jest` is transpile-only, so a green unit suite says nothing
about type errors that break the deploy build. A full `tsc` build MUST pass.
**Enforced by:** gate `[6]`

### INV-STRUCT-003 — The backend MUST lint clean under the deploy command
**Applies to:** backend
**Normative:** The exact `lint:ci` command the deploy pipeline runs MUST pass
with zero warnings.
**Enforced by:** gate `[15a]`

### INV-STRUCT-004 — Portal type errors MUST ratchet down
**Applies to:** apps/portal
**Normative:** The portal's own `typecheck` script points at a solution-style
tsconfig and compiles **zero** files. A real compile MUST be run and its error
count MUST never increase.
**Enforced by:** gate `[9]`

### INV-STRUCT-005 — Dependency security overrides MUST agree across manifests
**Applies to:** repo root
**Normative:** Security overrides MUST agree between the manifests, and an
advisory's applicability guard MUST be evaluated rather than assumed.
**Enforced by:** gates `[7]` and `[7b]`

### INV-STRUCT-006 — A refactor MUST NOT change dispatch semantics
**Applies to:** flutter, backend, portal
**Normative:** Moving a method to satisfy a line cap or a module boundary MUST
preserve how it dispatches. Converting an instance method to a Dart `extension`
method, or to a free function called directly, makes dispatch **static** — every
subclass override and every test fake silently stops intercepting it.
**Falsified by:** an `extension` method on a class whose subclasses or test
doubles override it; `override_on_non_overriding_member` from the analyzer.
**Why:** `signIn`/`resetPassword` were moved onto
`extension AuthActions on AuthNotifier` to fit the 200-line cap. Every test
fake's `@override` went inert and the live Supabase call ran instead. The only
signal was a Dart analyzer **warning**, which nothing was failing on.
**Enforced by:** gate `[40]` — `flutter analyze` treats
`override_on_non_overriding_member` as fatal.

---

## INV-SEC — secrets, headers, guards

### INV-SEC-001 — Migrations MUST NOT carry credentials or seed auth
**Applies to:** supabase/migrations
**Normative:** No credential literals, and no writes to `auth.users`.
**Enforced by:** gate `[16]`

### INV-SEC-002 — The portal CSP MUST be singular and narrow
**Applies to:** apps/portal
**Normative:** Exactly one policy, Stripe-capable, and not broadly widened.
**Enforced by:** gate `[29]`

### INV-SEC-003 — A guard MUST have preservation tests
**Applies to:** every surface
**Normative:** Every guard MUST be accompanied by tests proving it still admits
the legitimate paths, mutation-proven by making the guard maximally strict and
watching those tests fail.
**Falsified by:** a guard whose only tests assert rejection.
**Why:** seen 8+ times — a fix that blocks a legitimate user is a defect, not a
conservative choice.
**Enforced by:** `UNENFORCED` — process obligation of the FIX step above.

### INV-SEC-004 — A client value MUST NOT be authority over server state
**Applies to:** backend, edge
**Normative:** A client-supplied value (a clock, an intent flag, an id the
caller chose) MUST NOT be treated as authority. It MUST be server-observed or
server-signed.
**Falsified by:** a handler trusting a client id over the caller's JWT.
**Enforced by:** `UNENFORCED` — detection only.

### INV-SEC-005 — Logs and responses MUST NOT carry secrets or PII
**Applies to:** backend, edge
**Normative:** Provider callbacks, webhook bodies, phone numbers and message
contents MUST NOT be copied into logs, and internal error text MUST NOT be
echoed in a response body.
**Falsified by:** `JSON.stringify(rawBody)` in a log; `error.message` in a
public response.
**Enforced by:** `UNENFORCED` — detection only.

---

## INV-VERIFY — the integrity of the checks themselves

> This domain is the self-improving half of the loop. A defect here does not
> break the product; it breaks the loop's ability to see that the product is
> broken, which is worse.

### INV-VERIFY-001 — A gate MUST be proven able to fail
**Applies to:** every gate and every regression test
**Normative:** Every gate and every regression test MUST be mutation-proven:
break the thing it guards, watch it fail, restore, watch it pass. A check is
guilty until a mutation proves it can fail.
**Falsified by:** a gate whose enforcement branch has never been exercised.
**Why:** seen 13+ times — including three checks that had never run at all.
**Enforced by:** `UNENFORCED` — process obligation of the VERIFY step above.

### INV-VERIFY-002 — A tree-walking check MUST assert it scanned something
**Applies to:** every gate
**Normative:** A `find`/`grep`/`walk` over a missing or renamed tree returns
nothing, and nothing found reads as nothing wrong. Every tree-walking gate MUST
assert a non-empty floor of files or blocks scanned.
**Enforced by:** `scripts/check-gate-floors.mjs` (gate `[35]`)

### INV-VERIFY-003 — A test MUST be able to fail
**Applies to:** backend, portal
**Normative:** A test block whose assertions are absent, tautological, or
reachable only inside a loop or branch the test never proved runs, passes
whatever the product does. The counts MUST ratchet down and MUST NOT increase.
Environment fixtures (`document.body`, an RTL `container`) are not assertion
subjects.
**Why:** `expect(container).toBeTruthy()` scored as coverage; 1,373 portal
bodies sat behind a reported count of 159.
**Enforced by:** gates `[11]`, `[34]`, `[34b]`

### INV-VERIFY-004 — A test MUST NOT mock the module under test
**Applies to:** apps/portal
**Normative:** A suite MUST NOT `vi.mock` the module it claims to exercise. The
mock replaces the subject, so the assertions describe the mock and the product
is never run.
**Enforced by:** gate `[33]`

### INV-VERIFY-005 — A test MUST reference the product it claims to test
**Applies to:** apps/portal
**Normative:** A suite that imports nothing but its test framework and asserts
on literals it just wrote covers nothing.
**Enforced by:** `scripts/check-portal-orphan-tests.mjs` (gate `[36]`)

### INV-VERIFY-006 — The verification receipt MUST be bound to the exact tree
**Applies to:** backend
**Normative:** The canonical backend verification receipt MUST be fail-closed
and bound to exact HEAD, staged/unstaged tracked state, and non-ignored
untracked inputs.
**Enforced by:** gate `[28]`

### INV-VERIFY-007 — Verification workflows MUST be wired and fail closed
**Applies to:** .github/workflows
**Normative:** A workflow whose command, trigger or bundle gate is absent is not
a check. A workflow file that cannot parse never runs at all.
**Why:** the branch-protection workflow requested `administration: read`, which
is not a grantable permission, so the file was invalid and the job never ran.
**Enforced by:** gates `[24]` and `[30]`

### INV-VERIFY-008 — The local gate script MUST actually mirror CI
**Applies to:** scripts/ci-local-gates.sh
**Normative:** Every surface's real suite MUST run in the local mirror. A static
guard over a workflow's YAML is not a substitute for running that workflow's
command.
**Why:** the script called itself a local mirror and never ran Flutter at all;
196 broken Flutter tests and an exit-1 analyze sat in the tree behind 39 green
gates. The edge Deno suite had the same hole before it.
**Enforced by:** gates `[12]` and `[40]`

### INV-VERIFY-009 — Generated artefacts MUST be regenerated inside verification
**Applies to:** backend verification
**Normative:** A generated client that lives in `node_modules` never
regenerates on a warm tree. Generation MUST be a pre-step of the verification,
never left to `postinstall`.
**Why:** the suite and the tsc gate validated against a schema that no longer
existed, hiding a service upserting on a compound unique the schema had dropped.
**Enforced by:** `scripts/canonical-backend-verification.mjs`

### INV-VERIFY-010 — Evidence MUST live inside the mount that reads it
**Applies to:** every check that reads files
**Normative:** A check reading files outside the mount its CI runs in degrades
silently. Either vendor the evidence inside the mount with a freshness gate, or
make its absence a hard failure. An `existsSync()` fallback is a dead check.
**Why:** a cascade-drift test parsed `supabase/migrations`, absent from the
backend-only Docker mount, so it saw 1 of 149 migrations and stayed green.
**Enforced by:** gate `[31]` vendors the DDL and gates its freshness; the
general rule is `UNENFORCED`.

### INV-VERIFY-011 — A parser MUST NOT assume house style
**Applies to:** every gate that parses source or DDL
**Normative:** Qualifiers and formatting variants MUST be optional in the
pattern, and the parser MUST assert non-vacuity: every guarded name must
**resolve** in the parsed corpus.
**Why:** every regex required a literal `public.` prefix; unqualified DDL made
22 REFERENCES and 20 ADD COLUMNs vanish, and three tenant annotations were then
derived from their absence.
**Enforced by:** `scripts/check-gate-floors.mjs` (gate `[35]`) covers the
non-vacuity half; the style-independence half is `UNENFORCED`.

### INV-VERIFY-012 — A test asserting an absence MUST prove presence was possible
**Applies to:** every surface
**Normative:** A test that asserts something is absent MUST first prove the
source could have shown it present. Otherwise the test passes because the
mechanism is broken.
**Why:** two specs asserted `tenant_id` was absent from three tables that have
had the column since an applied March migration — the tests defended a wrong fix.
**Enforced by:** `UNENFORCED` — process obligation of the VERIFY step above.

### INV-VERIFY-013 — A fix MUST address the class, not the instance
**Applies to:** every finding
**Normative:** On finding a defect, derive its general form, search for that
form across every surface, and fix all of it. When an existing fix is found,
derive the bug's general form and grep for it — never assume the fix generalised.
**Why:** the role-rank bug was fixed in three separate rounds because each pass
covered only the reported instances. This clause is why SPECIFY exists.
**Enforced by:** `UNENFORCED` — process obligation of the FIX step above.

### INV-VERIFY-014 — A delegated lane whose runner was blocked is unverified
**Applies to:** the loop's own orchestration
**Normative:** Per-finding mutation proofs say nothing about the suite. Work
from a delegated agent MUST NOT be committed until the **full** suite for that
surface has been run centrally. An agent reporting that its own runner was
blocked, sandboxed or killed makes its entire lane unverified, however good its
individual proofs look.
**Why:** a lane mutation-proved ~30 real findings and shipped 196 failing tests
and an analyzer regression that made every auth test fake inert.
**Enforced by:** gate `[40]` for Flutter, `[12]` for edge, and the canonical
receipt (gate `[28]`) for the backend; the general obligation is process.

### INV-VERIFY-015 — A stalled or killed run is never a clean round
**Applies to:** the loop
**Normative:** A round reports zero findings only when every detection angle
**completed**. A run that stalled, hit a limit, or was killed is a false zero
and MUST be re-run in full.
**Why:** three false zeros have been rejected on this basis.
**Enforced by:** `UNENFORCED` — process obligation of the RECORD step above.

### INV-VERIFY-016 — Mutation stubs MUST NOT survive in source
**Applies to:** backend, portal
**Normative:** The mutation-proof protocol edits source. No stub may remain.
**Enforced by:** gate `[10]`

### INV-VERIFY-017 — Test discovery MUST cover every test file
**Applies to:** apps/portal
**Normative:** The runner's discovery globs MUST match every test file in the
tree. A test the runner never collects is indistinguishable from a passing one.
**Enforced by:** gate `[21]`

### INV-VERIFY-018 — Git hooks MUST be executable
**Applies to:** .husky
**Normative:** Git silently ignores a hook without the executable bit.
**Enforced by:** gate `[13]`

### INV-VERIFY-019 — No ignore rule may hide files inside a source tree
**Applies to:** repo root
**Normative:** A `.gitignore` pattern MUST NOT match paths inside a source
tree. A bare pattern silently excludes real source from review, from the gates
that walk it, and from the deploy.
**Enforced by:** gate `[14]`

### INV-VERIFY-020 — Semantic regression suites MUST run
**Applies to:** migrations, safety rails, service worker, loop graph, Flutter CI
**Normative:** The migration semantic suites, the dangerous-bash safety rails,
the offline service-worker policy suite, the loop-graph orchestrator suite and
the Flutter workflow trigger/failure-propagation guards MUST all run in the
local mirror.
**Enforced by:** gates `[17]`, `[18]`, `[19]`, `[20]`, `[22]`

### INV-VERIFY-021 — The auth-bypass e2e spec MUST still assert
**Applies to:** e2e
**Normative:** The auth-bypass end-to-end spec MUST retain live assertions. A
security spec that has been softened to a smoke test still reports green while
proving nothing about the bypass it was written for.
**Enforced by:** gate `[32]`

### INV-VERIFY-022 — Every gate MUST cite the clause it enforces
**Applies to:** scripts/ci-local-gates.sh, this file
**Normative:** Every gate MUST declare the clause it exists to protect, and
every clause MUST resolve its `Enforced by:` reference. A gate with no clause
cannot be reviewed; a clause with no gate is visible debt, and the count of
`UNENFORCED` clauses MUST NOT increase.
**Enforced by:** `scripts/check-spec-traceability.mjs` (gate `[41]`)

### INV-VERIFY-023 — A test MUST NOT re-implement the behaviour it verifies
**Applies to:** every surface
**Normative:** A test double MUST NOT contain a second implementation of the
subject's logic. When the mock computes the answer, the assertions describe the
mock, and the real implementation can diverge from it — or never be called at all
— without a single test turning red.
**Falsified by:** a mock whose body reproduces branching the subject owns; a
fixture asserting a field the real endpoint never returns.
**Why:** R120 — the bulk-import suite re-implemented `bulk-import-validate` inside
its own `invoke` mock and asserted a `duplicates` field the deployed function does
not return. Round 117 found the same shape in an RBAC suite.
**Enforced by:** `UNENFORCED` — gate `[33]` catches the narrow case where the
subject's own module is mocked, but not a re-implementation inside a transport
double.

### INV-VERIFY-024 — A source-text assertion is not a behavioural proof
**Applies to:** every surface, and especially supabase/functions
**Normative:** Where a subject is invokable, its regression test MUST invoke it
and observe its effects. A test that reads the subject's SOURCE and asserts on
the text it contains proves only that a line exists — it catches a DELETED guard
and misses a NEUTERED one, which is the likelier regression because it is what a
careless refactor produces. Where a handler is not invokable, the fix is to make
it invokable (export it, inject its boundaries), not to settle for text.
**Falsified by:** `Deno.readTextFile(new URL("./index.ts"` or `source.includes(`
standing as the ONLY assertion for a behaviour the subject can be made to
perform.
**Why:** R120 — the Airtel and MTN whole-unit money guards were fixed correctly,
but their handler-level proofs were text assertions over unexported
`serve(async (req) => …)` closures. Neutering the guard
(`if (wholeUnitRejection)` -> `if (false && wholeUnitRejection)`) left all 13
tests green; the guard was disabled and nothing noticed. The sweep that followed
found 132 source-reading test files in supabase/functions alone.
**Note:** disk-enumeration tests that assert a CLASS holds across every sibling
("no provider initiator may contain `Math.round(amount)`") are legitimate and
valuable — they stop a newly added sibling shipping without the guard. This
clause forbids text as the ONLY proof, not text as an additional one.
**Enforced by:** `scripts/check-behavioural-proofs.mjs` (gate `[44]`)

---

## Enforcement debt

Clauses marked `UNENFORCED` are found by detection agents each round rather than
by a mechanical check. That is not a failure — some of these shapes are
genuinely semantic — but the count is tracked and gate `[41]` refuses to let it
grow. The current count lives in `scripts/.spec-unenforced-baseline`.

The standing goal of the SPECIFY step is to move clauses out of this list: when
a round finds the same `UNENFORCED` clause violated again, the round's job is
not only to fix the instance but to ask whether the shape has finally become
mechanically checkable.
