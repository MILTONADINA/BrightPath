# Method and repeatable command ledger

Scope and verdict

This is a read-only product-source audit at source revision 63fd42fbbc838dca07fa69c922eed210e3ab95d2. It changes only this evidence folder. The result is PARTIAL, not a release verdict or a certification that every product gap has been found. No source claim establishes current database contents. No external mission board or job scheduler was changed; jobs.json is a proposed, decision-gated queue for the supervising session.

Authority / context read

The worker prompt was read in full first. Repository context reads included root AGENTS.md/CLAUDE.md, backend/AGENTS.md, the scoped Supabase rules, MASTERPIECE_WORKFLOW.md, the full FIRST_SCHOOL_PORTAL_V1 profile, first-school role catalogue, role adapters, lifecycle/cohort ports and concrete module providers. Relevant prior hits read before classification included features/feature-04-admissions.md:305-313, feature-11-country-profiles.md:175-188, feature-30-principal-capabilities.md:398-423, docs/audit/MEGA_SWEEP_BACKLOG.md:1256-1270, and the grade/referral grant evidence records. Prior records were hints only; no old test receipt was claimed as a current pass. External memory/job/decision files were not read because the task restricts work to this checkout and their old statements are not runtime evidence.

Shell commands executed in this session

1. git status --short && git branch --show-current && git rev-parse HEAD
   Result: clean start, docs/unbuilt-product-audit-20261221, 63fd42fbbc838dca07fa69c922eed210e3ab95d2.
2. python3 docs/evidence/unbuilt-product-audit-20261221/audit.py
   Executed during extraction refinement, and executed again by each refine.py invocation. Early counts are superseded, not release evidence.
3. python3 docs/evidence/unbuilt-product-audit-20261221/refine.py
   Executed standalone and as the first half of the command below. This executes audit.py itself, then reconciles current source declarations and reviewed samples.
4. python3 docs/evidence/unbuilt-product-audit-20261221/refine.py && python3 docs/evidence/unbuilt-product-audit-20261221/queue.py
   Final source census and proposed queue generation. Run this before the verifier when reproducing.
5. python3 docs/evidence/unbuilt-product-audit-20261221/verify.py
   Evidence integrity/count/lane validation only, not a product test suite. Its AUDIT_* lines are the final count receipts. report.json records the requested task-specific report; the final chat uses the worker envelope format.

Additional read-only shell inspection: git diff --check, git status --short, git diff --name-only 63fd42fbbc, and git config --get core.hooksPath. The configured .husky/pre-commit was read before committing; it performs the repository's staged secret scan and does not run product suites for an evidence-only change. Git diff/status and the one unsigned evidence commit are checked after artifact validation. The commit hash is reported from actual git output rather than written recursively into its own report.json. There is no push.

Reproduction from the repository root

    python3 docs/evidence/unbuilt-product-audit-20261221/refine.py
    python3 docs/evidence/unbuilt-product-audit-20261221/queue.py
    python3 docs/evidence/unbuilt-product-audit-20261221/verify.py
    git diff --check
    git status --short

Scripts are stdlib-only and import no NestJS, provider SDK or application code. audit.py obtains only the tracked filename set via git ls-files, reads explicitly selected backend/edge/migration/portal source and canonical JSON/schema files, and hashes those inputs. Source files named as seeds/tests/fixtures/generated are excluded from runtime readers/writers. Numbered migration SQL is separately scanned, including potential trigger/function/backfill writers; an INSERT or UPDATE in a migration counts as a potential writer even if the function is never called. Deletions are recorded separately, not treated as the requested create/update lifecycle. Mapped table name, Prisma delegate model name and literal SQL are all searched. tables.json retains every model, not just candidates; per-model reference lists are the first occurrence in each non-test file, not every lexical occurrence.

The initial call detector compares the existing portal graph with the stored backend operation census, normalizing path-parameter spelling. The refinement separately parses current literal @Controller and HTTP-method decorators and fresh direct portal transports, retaining templates only when their dynamic segments can be conservatively normalized. Missing method/path pairs are candidates, not observed HTTP 404s. Every list A generated operation with zero portal-name references remains in calls.json; current direct-path calls and historical wrapper hints are separate. "Enabled" always means proposed list A membership, never signed runtime admission. The profile is a draft and confers no activation.

Grant extraction enumerates literal capability vocabularies, literal school/permission decorators and authority calls, with file/line locations. A positive role-catalogue entry or adapter map is evidence of a possible grant source, not evidence a principal actually has one. Negative confirmation is narrower: the bound lifecycle/cohort resolver's closed maps reject the capability, or research capability authority reads a table with no detected creator. Other empty maps, DenyAll ports and unresolved symbol-derived assertions remain visible but are not promoted to confirmed absence. A governed research data-purpose grant writer is not a capability-grant bootstrap.

Sample checks and falsification

sample-checks.json retains exactly ten source checks for each list, the opened source location, semantic finding and held/falsified result. tables: 10/10 static read/no-detected-writer claims held; grants: 10/10 closed-map claims held; stored missing-handler detector: 8/10 held after reading current controllers; generated-name-only screen detector: 1/10 held, with nine falsified by actual direct/path-wrapper calls. These figures measure the sampled claim, not test coverage. verify.py recounts them and rejects treating a name-only candidate as a confirmed screen gap. The complete inventories are not truncated for size. Only ten of the table candidates received individual operation/conditional-empty-state interpretation; remaining rows have hints and are explicitly unreviewed.

Limits

- No live or local database inspection: "read/no writer found" is not "empty today". Provider-owned auth stores, imported data and historical migrations can legitimately populate a table.
- A migration function/backfill can count as a writer without being an enabled product creation journey. Likewise legacy backend writers may be denied by the release profile. This audit does not close the earlier enabled-enrolment-store mismatch.
- Dynamic delegates, aliases, nested Prisma relation reads/writes, raw SQL built from fragments, database functions composed from strings, stored procedures, views and provider-internal writes can escape the lexical census.
- Literal capability extraction does not resolve every constant, union, computed permission string, composite decorator or arbitrary dependency-injection/dataflow path. Most empty-map/deny-provider paths need follow-up tracing; the confirmed grant count is a lower bound, not a complete missing-authority census.
- Source controller parsing does not compile Nest routes, prove module registration, decode all computed/versioned bases, resolve wildcards or establish enabled success. Stored generated operations/OpenAPI/portal graph may be stale.
- Wrapper URLs and methods can be assembled dynamically. Zero generated-operation-name references demonstrably overstates missing screens. The two reviewed no-portal-call operations are a subset, not a complete screen count.
- Operation and screen hints in tables.json are coarse file-import/controller associations, not function-level dependency or UI-reachability proof. Exact school outcomes remain unreviewed except the ten rows in review.md.
- No test suite, package installation, Docker, listening server, migration application, hosted-service access, GitHub write or production action was run. Evidence validation is not proof of product correctness or release readiness.
- Candidate jobs are not all builder-ready. VERIFY_BEFORE_BUILD and broad backend/UI lanes require source confirmation and CTO narrowing. Product, security, custody/retention and activation decisions require Milton; school policy values require the school. No grant/role is invented by this queue.

LESSONS

Anomaly | instance correction | tool cause | earliest class check | proof

Generated Markdown had duplicate final newlines | regenerated calls.md/review.md with one final newline | audit.py and queue.py Markdown writers appended a newline to already-terminated output | git diff --cached --check | initial check rejected both EOF blank lines; the repeated check after fixing the shared writers is the acceptance command.

Schema DDL appeared as a runtime reader | excluded backend/prisma/applied-ddl.sql from runtime scan | audit.py backend source selection included .sql schema material | verify.py refuses hostel_rooms in the final no-writer list | AUDIT_VERIFY_CLASSIFICATION line.

Historic route inventories missed current impersonation handlers | retained current-source route declarations and rejected both false missing-handler candidates | stored operation-catalogue/portal-call evidence is not guaranteed current | refine.py compares current @Controller/@Get declarations before accepting a candidate | sample-checks.json records two falsifications; AUDIT_SAMPLE_REPORT quotes 8/10.

Generated operation-name absence implied duplicate UI work | current path-based calls and wrapper traces falsify nine samples | requested name-only method does not model path transports | verify.py refuses an unreviewed name-only record as a confirmed screen gap (negative control) and admits reviewed no-call records (positive control) | AUDIT_VERIFY_CLASSIFICATION and 1/10 sample result.

Question marks inside URL template expressions looked like query delimiters | normalize interpolation before stripping query strings and reject conditional/partial dynamic segments | audit.py canon originally stripped query delimiters before template recognition | refine.py dynamic_safe rejects incomplete/conditional segments rather than manufacturing a missing route | malformed speculative bindings disappeared on the repeated refinement; all remaining limitations remain explicit.

Legacy and enabled writers were conflated | student_enrollments is explicitly excluded from literal no-writer claims and the enabled-store decision remains J001 | the brief's earlier finding is about enabled writers, whereas the requested table census counts all non-test writers | evidence classifications never establish release activation; verify.py pins PARTIAL | review.md distinguishes the stores and the queue starts with the owner/CTO decision.
