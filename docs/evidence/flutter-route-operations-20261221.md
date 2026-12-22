# Native route operation bindings — bounded worker evidence

Verdict: PARTIAL. This is local implementation/test evidence, not native profile admission, release readiness, or live evidence. Base: 63fd42fbbc838dca07fa69c922eed210e3ab95d2. The containing commit is the worker's single unsigned commit; its identifier is in the final worker JSON.

## Confirm first: source-bound gaps on the base checkout

- Route operation bindings: apps/flutter/lib/core/capabilities/capability_destination_rules.dart:60-85 had only null operation ids, including timetable. apps/flutter/lib/core/router/app_router.dart:106-149 registers attendance, grade and messaging entry/detail routes and timetable. There is no registered approvals or notifications screen in that route graph.
- Role-label authority: apps/flutter/lib/core/router/app_router_redirect.dart:9-24 and :57-66 redirected callers by expanded role names before capability admission. This could substitute Home for the requested refusal, including for an admitted operation.
- Ungated Home bypass: apps/flutter/lib/core/capabilities/capability_home_gate.dart:12-31 and :38-49 let every non-prototype role dashboard load without operation admission. Those dashboards have independent business reads: dashboard_profile_provider.dart:40 (/users/me/profile), home_screen.dart:13 (/analytics/dashboard/stats), teacher_dashboard_provider.dart:28,37 (classes and timetable), parent_dashboard_provider.dart:31 (grades). These feature files are untouched.
- Existing capability refusal and freshness checks were already built: capability_admission.dart:10-20,70-98, capability_projection.dart:129-157; `git log -1 --format="%h %s" -- apps/flutter/lib/core/capabilities/capability_admission.dart` returned `7a91f4d2fb feat(41): FR-008 FR-009 FR-010 US-41.4 US-41.5 native capability-projected destinations and correction sheet`. Reused rather than duplicated. The current refusal page's last change is 20aad642c1 (native Material pages), not a new screen in this job.

## What changed

1. Bound /timetable to BP-TIMETABLE-VIEW-001, the vocabulary /me/capabilities actually returns. Backend release-catalogue.entries.ts:5357-5360 associates timetable.version.current_read with GET /api/v1/timetables/current and that requirement_id. verified-release-catalogue.adapter.ts:79-95,149-171 projects requirement/capability identifiers, not Swagger or generated route-inventory identifiers. timetable_current_loader.dart:56-67 makes the entry request.
2. Recorded the actual first backend read bindings for the first-school route families. Kept operationId null where the entry handler has no published release mapping. In particular, did not substitute attendance commit or grade publication authority for a legacy class/roster/grade feed. Added a separately matched /messages/:conversationId read and an explicit unavailable notifications rule. Parameter matching prefers deeper rules and then static segments, so /messages/new cannot be shadowed by the detail rule.
3. Removed role-label decisions from authentication redirects, including the hydration branch's dependence on an empty roles list. Authentication/identity/compliance still run before capability admission. The exported legacy roleGuards inspection seam is now empty, preserving out-of-lane consumer compatibility without granting authority.
4. Made /home a data-free neutral landing for every identity. RoleHome is never mounted by the production route. The operation-filtered shell remains the way to enter admitted journeys. Home's wording does not falsely claim there are no admitted journeys. Layout: existing Home app bar, explanatory body, existing shell navigation; no new screen layout.
5. Added rule-by-rule pure decisions and real-router refusal widgets for absent, unavailable and stale projections, including the visible refusal action. The production timetable rule is tested for refusal, admission/resumption (with query preserved), and revocation. Unmapped rules are explicitly tested as never admitted, not falsely reported as working journeys.

Current touched library line counts (from read_file): capability_destination_rules.dart 171; capability_home_gate.dart 48; capability_providers.dart 135; app_router_redirect.dart 49. No generated contract, release profile, catalogue, baseline, migration, authentication/custody, attendance feature, database or tool file is changed.

## Entry-handler trace and catalogue owner handoff

These are documentation bindings, not authority. Null means no operation identifier was invented.

| Native route | First handler(s) in this checkout | Caller trace | Projection id / action needed |
|---|---|---|---|
| /attendance | GET /api/v1/classes | attendance_classes_provider.dart:28 -> core/offline/class_cache.dart:37-40 | null; catalogue owner must map the actual entry read or authorize replacement with an approved attendance projection |
| /attendance/mark | GET /api/v1/students | attendance_marking_loader.dart -> attendance_roster_loader.dart:53,165-172 | null; owner mapping for the roster read; a later attendance commit is not an entry-read grant |
| /grades/entry | GET /api/v1/classes | grade_classes_provider.dart:35 -> core/offline/class_cache.dart:37-40 | null; owner mapping for this picker and subsequent independent reads |
| /grades | GET /api/v1/grades; GET /api/v1/students/by-profile/:profileId/id; GET /api/v1/parents/:parentId/linked-students | grades_view_provider.dart:87-108 -> core/api/self_scope.dart:38-40,60-65 | null; needs an approved native grade-view entry contract, not BP-GRADE-PUBLISH-001 merely because it exists |
| /messages | GET /api/v1/messages/conversations | messages_repository.dart:87-90 | null; owner publishes the inbox entry operation |
| /messages/new | GET /api/v1/conversations/available-teachers | new_conversation_providers.dart:63 -> messages_repository.dart:149-152 | null; owner publishes the recipient-directory entry operation |
| /messages/:conversationId | GET /api/v1/messages | conversation_messages_load.dart:9 -> messages_repository.dart:61-68 | null; owner publishes the conversation-history entry operation |
| /timetable | GET /api/v1/timetables/current | timetable_current_loader.dart:56-67 | BP-TIMETABLE-VIEW-001; existing mapping, no catalogue edit needed here |
| /notifications, /approvals | none: no registered screen/entry loader | app_router.dart route graph | null; owner must define the journey and entry handler before binding or registration |
| /home | none after this change | capability_home_gate.dart | intentionally ungated, data-free; dashboard business reads cannot inherit any destination's grant |

catalogue_entries_needed:
- route: /attendance; operation_id: null; reason: actual classes entry handler is unmapped; owner chooses its approved projection vocabulary.
- route: /attendance/mark; operation_id: null; reason: actual students roster entry handler is unmapped.
- route: /grades/entry; operation_id: null; reason: actual classes entry handler is unmapped.
- route: /grades; operation_id: null; reason: existing staff/self/guardian entry handlers are not a single approved native grade-view operation; replace or approve a coherent entry contract.
- route: /messages; operation_id: null; reason: inbox entry handler is unmapped.
- route: /messages/new; operation_id: null; reason: recipient entry handler is unmapped.
- route: /messages/:conversationId; operation_id: null; reason: history entry handler is unmapped.
- route: /notifications; operation_id: null; reason: no screen or entry handler yet.
- route: /approvals; operation_id: null; reason: no screen or entry handler yet.
- route: /home dashboards; operation_id: null; reason: multiple independent reads have no dashboard entry contract; do not restore role-based dashboards.

regen_needed: none for this source change. The catalogue owner must run canonical regeneration/freshness checks when publishing any missing bindings; do not hand-edit generated clients.

baseline_changes_needed: none requested. The unrelated inherited crypto inventory mismatch needs owner investigation/canonical regeneration, not a raised floor or a hand edit.

Other native modules (transport, assets, sync/repair, TVET, payment, health/security prototypes) retain existing default-deny behavior; this job does not claim their journey completion. The native release profile stays disabled. No synthetic test projection is production admission.

## Executed verification and failing-first / break-and-restore proofs

Commands below run from apps/flutter unless marked repository root. Every Flutter test used two workers and FLUTTER_SUPPRESS_ANALYTICS=true. Heavy steps were preceded by `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`, returning OK (not HIGH).

- Root dependency prerequisite: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` — last line `Done in 12.3s`.
- Generation prerequisite: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 15 dart run build_runner build --delete-conflicting-outputs` — last line `  Built with build_runner/aot in 46s; wrote 2808 outputs.` Only ignored generated/cache outputs; no tracked generator output is part of the change. Existing generator warnings about the ignored option and analyzer/SDK version were not used to modify pins.
- Failing first, bindings and auth redirect: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/core/router/native_route_operations_test.dart --concurrency=2 --reporter=expanded` — `00:00 +22 -2: Some tests failed.` Expected BP-TIMETABLE-VIEW-001 but actual null; expected null auth redirect but actual /home. Both named acceptance tests failed on the original source.
- Deliberate mutation of those two parts after implementation: temporarily removed the timetable binding and reintroduced the empty-role attendance redirect. `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/core/router/native_route_operations_test.dart --concurrency=2 --reporter=expanded --name='published timetable operation|authentication redirect never'` — `00:00 +0 -2: Some tests failed.` Both mutations were restored before the final passing module run.
- Home failing first: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/core/capabilities/native_home_admission_test.dart --concurrency=2 --reporter=expanded --plain-name='unbound home dashboards never load business data by role label'` — `00:00 +0 -1: Some tests failed.` The original helper returned false for management without a dashboard operation.
- Home deliberate mutation: temporarily replaced the production neutral landing with an empty widget. `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/core/capabilities/native_home_admission_test.dart --concurrency=2 --reporter=expanded --plain-name='home is a data-free landing without feature adapters'` — `00:00 +0 -1: Some tests failed.` The neutral state was absent. Restored before the final passing module run.
- Module check, one command with two attempts: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/core/router test/core/capabilities --concurrency=2 --reporter=expanded`. First attempt: `00:28 +120 -40: Some tests failed.` New deep-link widget fixtures incorrectly mounted unrelated Home adapters, and did not await projection replacement. Corrected the fixture to enter its deep link before mounting, and await the exact projection future. Focused correction check: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/core/router/native_route_refusal_test.dart --concurrency=2 --reporter=expanded` — `00:04 +40: All tests passed!` After the additional Home bypass fix, the final module attempt returned `00:16 +162: All tests passed!`. That is the restored passing evidence for bindings, authentication redirect and Home. No passing module run was repeated. Afterwards only trailing commas/formatting changed in tests, not behavior.
- Changed-file analysis, one command with two attempts: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter analyze lib/core/router/app_router_redirect.dart lib/core/capabilities/capability_destination_rules.dart lib/core/capabilities/capability_providers.dart lib/core/capabilities/capability_home_gate.dart test/core/router/app_router_test.dart test/core/router/app_router_coverage_test.dart test/core/router/native_route_operations_test.dart test/core/router/native_route_refusal_test.dart test/core/capabilities/fr_010_prototype_destinations_test.dart test/core/capabilities/native_home_admission_test.dart`. First: `19 issues found. (ran in 29.6s)` (required trailing commas in new/changed tests). Added commas, formatted, final: `No issues found! (ran in 22.5s)`.
- Root: `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest` — `selftest OK: 38 probe and ratchet cases hold`.
- Root: `nice -n 10 node scripts/check-tenancy-invariants.mjs` — `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9281 tenant-scoped calls scanned` (exit 0).
- Root: `nice -n 10 node scripts/check-backend-jest-mount-scope.mjs` — `PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- Root: `nice -n 10 node --test --test-concurrency=2 scripts/script-tests-registered.test.mjs` — `ℹ pass 15`; `ℹ fail 0`; last line `ℹ duration_ms 190.937125`.
- Root: `git diff --check` — exit 0, no output.

## Inherited red, with base proof

`nice -n 10 node scripts/security-inventories.mjs --check` returned:

    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

The identical line and exit 1 were reproduced from an archive of 63fd42fbbc, covering all scanner input roots plus scripts and inventory documents. Exact base command:

    BASE_PROBE=$(mktemp -d "$TMPDIR/flutter-route-base.XXXXXX") && git archive 63fd42fbbc -- scripts backend/src supabase/functions apps/portal/src apps/portal/functions apps/portal/public apps/marketing packages/shared/src apps/flutter/lib docs/security/inventories | tar --exclude='.env*' -x -C "$BASE_PROBE" && printf 'BASE_PROBE=%s\n' "$BASE_PROBE" && cd "$BASE_PROBE" && nice -n 10 node scripts/security-inventories.mjs --check

No environment file was extracted. `git diff --name-only 63fd42fbbc -- docs/security/inventories/crypto-inventory.json` returned no paths. The inventory is outside this lane and was not changed or regenerated. The base probe was moved to /Users/milton/.hermes/cache/scratch/flutter-route-base.GDvLlj because the shell's TMPDIR was not the runtime-advertised scratch directory. This inherited red is not claimed as a pass.

## Proposed general rule for the invariant owner

INV-AUTHZ-375: Every native business-data entry route MUST bind the operation vocabulary projected for its actual first backend read. A route, role label, generated inventory identity or admission of a later mutation MUST NOT substitute for that entry-read authority. Unmapped entry handlers, unavailable/incomplete/stale projections and unregistered journeys MUST retain a visible refusal and MUST NOT mount data loaders. Ungated landing pages MUST remain data-free. Static child rules MUST take precedence over parameter siblings without inheriting another entry handler's grant.

Enforcement evidence in this lane: native_route_operations_test.dart, native_route_refusal_test.dart, native_home_admission_test.dart. This is proposed text only; the canonical invariant specification was not edited.

## LESSONS

- Role dashboard bypass | changed Home to a data-free landing | capability_home_gate.dart previously defaulted non-prototype homes to allow | pure role-independent and widget adapter-free tests | original management home assertion failed; neutral-page mutation failed; restored module run passed 162.
- Deep-link fixture mounted unrelated adapters | enter the exact route before widget mount and await projection futures | native_route_refusal_test.dart originally pumped /home first | every rule now checks its visible refusal/action in the real router | first module run failed 40 fixtures; focused corrected 40 and final module 162 passed.
- Missing trailing commas | added required commas, then formatted | new test authoring did not follow analysis_options.yaml's multiline rule | changed-file Flutter analysis | 19 issues first, no issues after correction; no suppression.
- Inherited inventory drift | left source and inventory untouched; proved the base failure | outside-lane docs/security/inventories/crypto-inventory.json | canonical read-only checker on current and base source | identical stale-file error on both; owner follow-up, no baseline weakening.
- Persisted shell cwd / scratch mismatch | used absolute checkout paths and moved the archive to the advertised scratch root | tool session retained apps/flutter cwd; shell TMPDIR differed from runtime description | inspect resolved tool paths / avoid relative project discovery | mistaken lookups returned Path not found; absolute lookups resolved the actual definitions; no incorrect-path edits.

## Follow-ups and unrun

- Catalogue owner: define/admit missing native entry contracts above; only then replace null bindings and run canonical generation and release checks. Mapping a requirement is not enabling a native release profile.
- Feature owners: grade-view/timetable providers still choose feed shapes by role labels. This job removes role authority from routing and Home; it does not claim those out-of-lane providers have become role-independent or first-school release-ready.
- Inventory owner: investigate/regenerate the inherited crypto inventory mismatch through its canonical process.
- unrun: `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test integration_test/attendance_flow_test.dart` — requires a device and an approved journey/profile; neither device nor native release activation is supplied/authorized in this job.
- No Docker, database, browser, port-8080, migration, live provider or hosted-service check was run. No backend endpoint/query was changed, so backend DTO/pagination/coverage generation requirements do not apply to this diff.
