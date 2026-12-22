# Follow-up method and limitations

Verdict: PARTIAL. This is a static source follow-up to the audit's immutable
419ee941f4ab520f2e4b3e6739e6429667da987d snapshot, not a product change, runtime
route probe, database-content assertion, release approval or live scheduler view.
The prior audit's files, including jobs.json and its extraction scripts, are
preserved byte-for-byte. New results supersede interpretations, not history.

## Candidate coverage

- Handlers: union ALL three stored candidate collections in calls.json:
  missing_from_route_census, raw_literal_missing_candidates, and
  missing_handler_bindings. Deduplicate exact binding strings while retaining
  every originating collection and call location. This yields 40 distinct
  candidates, not just the prior ten samples or the refined 32.
- Screens: recheck all 48 enabled_zero_operation_name_refs. Do not infer a screen
  miss from a generated operation-name miss. Read the current path call,
  file-local constants, importers, actual symbol invocation and mutation callback.
  Follow postIntent, selected grant URLs, BFF ceremony prefixes, generic
  correction aggregates and academic review action suffixes explicitly.
- Writers: scan ALL 131 stored read-no-detected-writer rows using model and mapped
  table spellings across tracked backend source/scripts/Prisma material,
  migrations (including SQL functions/triggers and migration tests), Edge source,
  supabase/seed.sql if present, provisioning and repository scripts. Retain the
  reference lines so remaining semantic review is addressable. Positive concrete
  writer sites classify 30 rows. The remaining 101 are listed individually as
  unchecked, NOT no_writer. This is deliberately incomplete semantic review:
  regex absence cannot rule out generic inserts, indirect SQL, aliases,
  provider-owned stores or external provisioning. No negative writer claim is
  made from the full-text scan.

## Route context

backend/src/app-setup.ts:158 sets api/v1 globally. No production enableVersioning
call was found; Swagger document version metadata is not URI versioning. Inspect
empty @Controller(), multiline and trailing-comma prefixes as well as ordinary
string prefixes. Match full segments and method, normalizing only parameter
names; a provider parameter can match a fixed provider literal. Inventory
applyDecorators factories as well: current LocalePolicySchoolRoutes/Read/Write
compose guards/admission/Swagger, not a hidden HTTP path. There were no remaining
unparsed controller prefixes in the follow-up's production source inventory.

has_handler means a declaration exists, not a reachable admitted operation.
Specifically browser support-elevation declarations explicitly say they are NOT
registered in AuthModule. Their original source-missing claim is refuted, but
runtime reachability is NOT established. Universal disabled-operation middleware
is not treated as a business handler. confirmed_missing means no same-method
product declaration matches in this source snapshot, not a measured HTTP 404.

## Screen and writer distinctions

calls_api is source wiring only; a live capability/profile may still hide or deny
it. listConfiguredSessions has a transport but no traced component consumer, so
it is unclear, not a proven screen and not an absent wrapper. No-call findings
are limited to current portal production source, not Flutter or live traffic.

A migration test's successful fixture insert or an in-memory seed is a writer of
kind test-only fixture. Its existence refutes the literal word "no writer" but
DOES NOT populate a school or answer who may create that data in the product.
Rejected update probes are retained separately, never sole creation evidence.
The release-evidence tooling writer at scripts/release-evidence/record-ux-evidence.mjs:109
is a concrete non-test producer; J171 is therefore disproved rather than a new
CRUD job. No tool in this follow-up connects to a database or runs those fixtures.

## Sorting policy

All 203 original job ids occur exactly once. Keep the original titles and
requirement links; add a concrete action or one blocking question separately.
Ready's six product UI slices cite existing feature requirements, actor/scope
rules and controller contracts; J007 is the separately authorized evidence-only
follow-up, not another product build. Ready does not authorize activation.

Closed grant misses remain authority/product-scope questions rather than
permission to widen list A. The admissions, boarding, conduct, tertiary attendance
and competency producer questions distinguish consuming a policy/grant from
issuing it; upstream/module reconciliation is engineering work, not automatic
escalation of every missing store to Milton. Where writer review is unchecked,
needs_architecture is explicitly PROVISIONAL triage, not a claim that a new ADR
has been proved necessary. This incomplete producer/spec reconciliation is why
the overall sorting verdict remains PARTIAL. Do not dispatch those rows as
confirmed product gaps. Per-row evidence and uncertainty are in jobs-sorted.json.

The assigned brief names three running dependencies: enrolment store move,
release catalogue pass and quiz stack decision. The waits rows name those jobs;
there is no independent scheduler receipt or claim they finished.

## Reproduction and documentary verification

From the repository root:

    python3 docs/evidence/unbuilt-product-audit-20261221/recheck.py --write
    python3 docs/evidence/unbuilt-product-audit-20261221/recheck.py --check
    git diff --check

The checker regenerates in memory, compares exact saved bytes, validates all
quoted file:line text, candidate coverage, ids, the five-way partition, ready
citations, original audit byte preservation and the add-only evidence lane.
This is documentary consistency verification, NOT a backend/portal test suite,
canonical absence gate, deployment check or production-completeness receipt.
No dependency installation, product tests, Docker, migration application,
network request, port listener, live Supabase/Vercel/Stripe or GitHub write is
part of the implementation.

## LESSONS

- Initial full inventory timed out after 600 seconds because comment stripping
  rescanned every large source for each writer candidate. recheck.py now caches
  cleaned writer source once and rejects files without either table spelling
  before per-model matching. The subsequent --write and --check commands are
  the completion checks; the timed-out run is not counted as complete evidence.
- Name-only API detectors miss selected URLs, BFF prefix wrappers, action suffixes
  and shared correction aggregates. recheck-decisions.json retains explicit
  chains; generation refuses an untraced ordinary positive wrapper and keeps
  the unused list wrapper unclear. The original ten-sample detector was not
  reused as the candidate population.
- Tool output truncation can cut JSON lines. Do not infer missing observations
  from captured terminal tails; the written complete JSON artifacts and their
  source-citation/partition checks are the result, not the truncated diagnostic
  inventories.
