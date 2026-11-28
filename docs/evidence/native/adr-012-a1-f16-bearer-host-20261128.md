# ADR-012 amendment A1 (DRAFT): F16 bearer-host rule test and mutation proof (2026-11-28)

- **Scope:** the proposed falsifier F16 in
  `docs/architecture/ADR/ADR-012-AMENDMENT-A1-DRAFT.md`, item 2. CI tier
  only. This is not custody evidence and approves nothing.
- **Test:** `apps/flutter/test/core/api/adr012_bearer_host_rule_test.dart`.
- **Toolchain:** Flutter 3.47.4 stable (framework revision `9584c6713b`).
  `dart run build_runner build` ran first, because the generated `*.g.dart`
  files are not committed. Every `flutter` and `dart` command ran with
  `FLUTTER_SUPPRESS_ANALYTICS=true`.
- **Base:** dev tip `63ed790268`. The test was committed as `750cae9730`.

## Results

| Run | Where | Result (quoted line) |
| --- | --- | --- |
| New test, unmodified code | this clone | `00:01 +10: All tests passed!` |
| Mutant 1: `onRequest` attaches the token without `_isNestTransport` | scratch copy (`mktemp -d`) | `00:01 +1 -9: Some tests failed.` (the 8 foreign-host cases and the foreign-401 case) |
| Mutant 2: `onError` refresh path without `_isNestTransport` | scratch copy | `00:01 +9 -1: Some tests failed.`, on `a 401 from a foreign host triggers no refresh and no bearer retry` (`Which: has length of <2>`: a retry was sent) |
| Mutant 3: origin check replaced by `target.host.endsWith(base.host)`, which ignores scheme and port | scratch copy | `00:02 +7 -3: Some tests failed.` (subdomain, `http` downgrade, different port) |
| Scratch copy restored from this clone's file | scratch copy | `00:01 +10: All tests passed!` |
| `flutter analyze` | this clone | `No issues found! (ran in 58.5s)` |
| `flutter test -j 3 test/core/api` | this clone | `00:25 +191: All tests passed!` |
| `node scripts/check-cross-surface-source-proofs.mjs` | this clone | `PASS` |
| `node --test scripts/verify-session-custody-claims.test.mjs` | this clone | `ℹ pass 11`, `ℹ fail 0` |
| `node scripts/check-spec-traceability.mjs` | this clone | `PASS` |
| `node scripts/check-flutter-transport-trust.mjs` | this clone | `PASS: Flutter uses platform TLS only (786 Dart files plus Android/iOS policy inputs)` |

The mutants were applied only to a copy of `apps/flutter` and
`packages/dart-sdk` in a fresh `mktemp -d` directory. This clone's `lib/`
was never edited.

## Limits

- The redirect case passed under every mutant. That is expected: it checks
  the Dart SDK rule that copies `authorization` only to a same-origin
  redirect (`dart-sdk/lib/_http/http_impl.dart:3067-3088`), and no app code
  takes part in it. It guards against an SDK or adapter change.
- F16 does not cover where the refresh token goes. The refresher sends it to
  `$supabaseBuildUrl/auth/v1/token`; no test here checks that target.
- These are host tests with an in-memory session. They say nothing about
  TLS on a device, a network attacker (proposed D7) or platform storage.
