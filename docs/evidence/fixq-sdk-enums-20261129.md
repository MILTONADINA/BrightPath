# Dart SDK parked findings — 2026-11-29

Scope: b:70, b:75, a:30 and a:32 of the assigned read-only triage tables.
This is a local implementation record, not a canonical receipt or release approval.
Status: partial; b:75 needs an architecture/product decision. No generated
sources, backend DTOs, OpenAPI document, ADRs or receipts were edited.

## b:70 — already fixed on this tree

DETECT / CLASSIFY: `git log -4 --oneline -- scripts/mobile-dart-sdk/extract-mobile-openapi.mjs`
identifies `bd8bb77b0e fix(dart-sdk): serialise numeric enums as numbers in the mobile SDK`.
The mobile generated `NativeBindDtoProtocolVersionEnum` has `wireNumber: 1`.
The stale finding's legacy `lib/` example must not be confused with `mobile/lib/`.

Clause: INV-CONTRACT-002 (each Dart SDK matches its declared OpenAPI surface)
and INV-VERIFY-013 (fix the class).

Proving test: `scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs`,
`INV-VERIFY-013 a numeric enum reaches the generator as an integer enum`.
The existing tests also sweep the complete mobile slice for surviving number
enums, reject unsupported fractional/null/empty/unsafe numeric enums, and reject
inline operation number enums. The prior fix does not mutate the canonical input.

VERIFY: `node --test --test-concurrency=2 scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs`
printed `ℹ pass 22` and `ℹ fail 0`.
`export FLUTTER_SUPPRESS_ANALYTICS=true; bash scripts/mobile-dart-sdk.sh --check`
printed `PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)`.
No new test or mutation was introduced for this already-fixed row, per step 1.
No new Dart round-trip test was run. No change or empty commit for this row.
Wire-shape changes in this job: none. Open questions: none for the mobile fix.

## b:75 — still true; decision blocked, not closed

DETECT: a command reading the two canonical schema properties printed:

    TransportErrorResponseDto: {"type":"number","nullable":true,"enum":[null],"description":"Always null on an error response"}
    IctServiceApprovedReferenceDto: {"type":"number","enum":[],"description":"Kind from the versioned reference vocabulary"}

Authoritative vocabulary source: `backend/src/it-support/services/ict-reference.validator.ts:13-21`
explicitly says that no accepted spec names the kind members and admits no kind.
The command inspecting that source printed:

    backend/src/it-support/services/ict-reference.validator.ts: export const ICT_REFERENCE_KINDS_V1: readonly string[] = Object.freeze([]);

`features/feature-20-ict-support.md:334` O-20-2 chooses a closed typed reference,
not the vocabulary's members. Its FR-008 requires projections to consume the
backend vocabulary unchanged. The task's requested "real value set" therefore
cannot be invented to make this enum nonempty.

Clause: INV-CONTRACT-002 and INV-VERIFY-013. This remains an in-scope defect,
not an already-fixed row or an accepted baseline.

Question: how should the canonical OpenAPI model represent the deliberately
uninhabited approved-reference kind before the architecture lane admits members?

1. Preserve the empty admitted set with an explicit impossible string schema.
   Cost: choose a supported OpenAPI 3.0 representation and prove that both
   generators preserve refusal rather than admitting arbitrary strings.
2. Publish an owner/architecture-approved nonempty versioned vocabulary.
   Cost: a product decision, validator/schema review and generated-client changes;
   this changes what approved references can be accepted.
3. Omit the approved-reference input from the currently available contract until
   the vocabulary is approved. Cost: public-contract and response compatibility
   review, rather than silently broadening the accepted values.

No candidate was selected. The row was stopped before tests/fixes/regeneration;
the full-SDK numeric normalization and transport decorator work in this row are
not claimed complete. No assertions, validators, vocabularies or baselines were
weakened. No mutation proof or passing test is claimed for b:75.
Wire-shape changes: none; the two invalid numeric enum shapes remain open.

## a:30 — explicit digest inventory and uncovered-part refusal

DETECT: `walkDartSources` omitted every `.g.dart` and walked only the legacy
`lib/`; existing freshness already rejected extra non-part legacy sources.
The ambiguity was missing accounting of exclusions, not a reproducible 802-file
hash count. Initial inventory printed:

    Coverage inventory: 5345 covered; 62 exclusions; 5407 total

Clause: INV-CONTRACT-002. Preserve the declared legacy digest inputs and hashes;
account separately for the mobile freshness boundary and build_runner parts.

Test first: `packages/dart-sdk/tool/contract_surface.test.mjs`,
`digest coverage rejects an uncovered generated Dart part` and
`digest coverage enumerates sources and gives every exclusion a reason`.
The first run failed because the new inspection boundary did not yet exist:

    SyntaxError: The requested module './contract_surface.mjs' does not provide an export named 'inspectDigestCoverage'

FIX: `inspectDigestCoverage` inventories all Dart files under both `lib/` and
`mobile/lib/`, reports the count covered by the unchanged legacy digest, and
lists every excluded path with its independent verification reason. Legacy
build_runner parts are rebuilt/analyzed by the canonical full-SDK script;
mobile sources and parts are byte-checked by the pinned mobile script. Orphan
parts with no companion source fail closed rather than being silently excluded.
The canonical check/write result and CLI output carry this inventory.

Siblings swept: legacy ordinary files, legacy generated parts, mobile ordinary
files, mobile generated parts, missing/extra/stale APIs/models, and the write
path. Both legacy and mobile orphan parts are negative fixtures. Existing
extra-source, missing-source and stale-byte checks remain intact.

Mutation: temporarily disabled the orphan-part guard (then restored it).
`node --test --test-concurrency=2 --test-name-pattern='digest coverage' packages/dart-sdk/tool/contract_surface.test.mjs`
printed `ℹ fail 2` and `AssertionError [ERR_ASSERTION]: Missing expected exception.`
After restoration, `node --test --test-concurrency=2 packages/dart-sdk/tool/contract_surface.test.mjs`
printed `ℹ pass 13` and `ℹ fail 0`.

The canonical CI prerequisite `dart run build_runner build` was then exercised
locally. It printed `Built with build_runner/aot in 78s; wrote 10288 outputs.`
After that, the inventory command printed:

    Coverage inventory after build_runner: 5345 covered; 5206 exclusions; 10551 total

The differing total is generated local build output, not a changed digest input.
No generated type changed, and no generator input or covered-file hash changed.
Commit: `0a2c473bef` (test and fix together). Wire-shape changes: none.
Open question: none about the inventory behavior. Full legacy freshness status
is recorded separately below; unit tests alone are not canonical closure.

## a:32 — first routing test gets its explicit timeout

DETECT: the first routing test had no explicit timeout. Clause:
INV-CONTRACT-002 (the declared SDK contract suite must execute reliably).
No new test or mutation required: the row explicitly requests a configuration
change and preservation of the existing assertions/count/floor.

Test: `packages/dart-sdk/test/generated_contract_routing_test.dart`,
`recordPayment posts its transaction DTO to FinancialController`.

Initial attempt could not load the package because local ignored build_runner
parts were absent. Exact error:

    lib/src/serializers.dart:5161:6: Error: Error when reading 'lib/src/serializers.g.dart': No such file or directory

Recovered using the same `dart run build_runner build` prerequisite used by
`scripts/ci-local-gates.sh:1344`. The unchanged suite then printed:

    00:13 +7: All tests passed!

FIX: attach `timeout: const Timeout(Duration(seconds: 90))` to the first test
only. Sweep: other tests perform subsequent requests after initialization; their
assertions and timeout configuration are unchanged. No floor was edited.
After the change, `export FLUTTER_SUPPRESS_ANALYTICS=true; dart test --concurrency=2 test/generated_contract_routing_test.dart`
from `packages/dart-sdk` printed:

    00:10 +7: All tests passed!

Commit: `c53af3429e`. Wire-shape changes: none. Open questions: none for the
requested timeout change. No `flutter analyze` run is claimed: no Flutter app
source was changed.

## Cross-cutting verification and limits

`node scripts/check-spec-traceability.mjs` printed:

    spec traceability: 389 clauses, 100 gates, 374 mechanical, 15 PROCESS, 0 UNENFORCED, 389 falsifiable / 0 not, 389 justified
    PASS

`gitleaks git --redact --log-opts "origin/dev..HEAD"` printed
`4:48AM INF no leaks found` before this record's commit. The final scan is run
after the record commit; its result must be quoted from the worker command log.
`git diff --check` produced no diagnostics.

The first full `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check`
attempt hit the terminal tool limit: `Error executing tool 'terminal': timed out after 420.0s`.
A tracked background retry was started with TMPDIR explicitly set to the Hermes
scratch directory. It was still generating at 663 seconds. Its Java child was
recorded as PID 23499, then stopped explicitly with `kill -TERM 23499` rather
than killing any process by pattern, name, group or parent. The stop command
printed:

    Stopped recorded SDK-check Java PID 23499 after the tracked retry exceeded eleven minutes; freshness remains unverified.

The tracked retry then exited 1. Its output repeated this generator warning:

    [main] WARN  o.o.c.languages.AbstractDartCodegen - Object (reserved word) cannot be used as model name. Renamed to ModelObject

This is an interrupted check, not proof of stale output or a diagnosed generator
failure. Full legacy freshness remains UNVERIFIED; no completion claim for that
check is made. Mobile freshness did finish successfully as recorded above.
No backend/portal/Flutter application changes were made, so their changed-file
lint/typecheck/test batteries do not apply. No full backend suite, Docker,
Supabase stack, migration application or external write was run.

Completion is partial, not "all four rows closed": b:75 is decision-blocked.
No backend/OpenAPI/SDK regeneration write was attempted for that blocked row;
there is no generated-output commit and no changed generated type to enumerate.
