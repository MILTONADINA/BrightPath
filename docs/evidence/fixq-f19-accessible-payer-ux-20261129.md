# fixq-f19: shared-device low-literacy payer presentation (finance-S4, US-19.10, FR-021)

Requirement id: BP-PAYMENT-ACCESSIBLE-UX-001. Acceptance obligation BP-PAYMENT-ACCESSIBLE-UX-AC-001.

## Sentences built from

- features/feature-19-finance-collection.md:143 (FR-021): "payment UX supports privacy, literacy and uncertain outcomes without scoring hardship ... A shared-device low-literacy payer sees exact fees/currency and safe alternatives; a timeout says reconciliation pending and prior payment timing cannot restrict a learner."
- BLUEPRINT.md section 12.5: "Payer UX supports low literacy, accessible alternatives, shared-device privacy, transparent exact fees/currency and an indeterminate/reconciliation state. Financial hardship, channel access or prior payment timing is not a risk score or basis for learner exclusion."
- docs/architecture/specs/UX_SPEC.md section 8: "Money always includes currency and exact formatting; untranslated provider status is mapped to a reviewed, non-fabricated user state. Low-literacy, feature-phone/assisted-channel and shared-device needs are validated for the selected cohort rather than inferred."
- FR-009: "Decimal columns serialise to JSON strings"; FR-013: "a lost initiation response after reconnect remains indeterminate and never invites another charge."

## Wireframe (native screen, written before the Flutter code)

    +--------------------------------------+
    | Your payment                  (h1, focus lands here)
    |                                      |
    | Fee amount                           |
    | KES 1,500.00        (large, exact wire string, localised grouping)
    |                                      |
    | [hourglass] Reconciliation pending   |   (status: icon + words, live region)
    | We are checking this payment. This   |
    | can take a few minutes. Do not pay   |
    | again.                               |
    |                                      |
    | Other ways to get help               |
    |  - Ask the school office about other |
    |    ways to pay.                      |
    |  - Ask a person at the school office |
    |    for help.                         |
    |                                      |
    | [ Check again ]  [ Finish and clear ]|   (each at least 48 x 48 dp)
    +--------------------------------------+

    After "Finish and clear", or when the app is paused or the session changes:
    +--------------------------------------+
    | This screen is cleared               |
    | Nothing about your payment is kept   |
    | on this device.                      |
    +--------------------------------------+

Reading order is top to bottom; there is no pay or retry-pay button on either surface.

## What was built

Portal (MUI v7, `apps/portal/src/pages/finance/collection/payer/`): `payer-intent-api.ts` (read-only GET /payments/intents/:id through the portal backend client, online only), `payer-view-model.ts`, `PayerPaymentView.tsx`, `PayerPaymentFlow.tsx`, test `PayerPayment.us-19.10.test.tsx`. Strings are in `apps/portal/src/i18n/languages/{en,fr}/payments.json` under `payer_view`.

Native (Flutter Material 3, `apps/flutter/lib/features/payments/`): `domain/payer_view_model.dart`, `presentation/screens/payer_payment_body.dart`, `presentation/screens/payer_payment_screen.dart`, test `test/features/payments/presentation/screens/payer_payment_screen_test.dart`. Strings are in `lib/l10n/app_{en,fr}.arb` (`payer*` keys); `flutter gen-l10n` regenerated the checked-in `app_localizations*.dart`.

Backend: the `it.todo` and its `// skip-ledger: finance-S4` marker in `f19-row-proofs-us-19-10.spec.ts` are replaced by a real row proof that the timed-out intent wire is an exact decimal string plus currency and carries no hardship, timing or restriction field. The `finance-S4` entry is removed from `scripts/masterpiece/state.json`; `check-skip-ratchet.mjs --update` lowered the baseline (45 to 44 skipped).

## Rules and the proof of each

- Exact fee and currency: the wire `reserved_amount` string and `currency` are shown with digits grouped as text (never a number, never rounded); a non-exact amount shows "Amount unavailable". Mutation proofs below.
- Pending wording: a timeout, lost response, offline state, `indeterminate` or `settled` reads "Reconciliation pending" with "Do not pay again"; never "failed", "paid" or "settled". A later timed-out check keeps the exact fee on screen.
- No scoring: nothing reads or shows created/checked timestamps, overdue, hardship or history; tests assert none of those words appear.
- Shared device: detail lives in component or State memory only; cleared on Finish, on a web-session SIGNED_IN or SIGNED_OUT event (portal) or the session stream (native), on `pagehide` (portal) or any non-resumed app state (native, `inactive` still draws frames so the task-switcher snapshot is the cleared screen), and on unmount or dispose; a read that returns after clearing is ignored. Portal asserts no `Storage.setItem` call and empty local and session storage; native has a source guard against database, preference and secure-storage imports.
- Accessible: labelled region and level-1 heading that takes focus, live-region status with icon plus words, screen-reader amount text ("1234.567891 K E S"), 48 px targets (portal) and 48 dp (native, plus `androidTapTargetGuideline`, `labeledTapTargetGuideline`, `textContrastGuideline` in light and dark), text only from the catalogues.

## Readings taken where the spec is open (most restrictive)

- "Safe alternatives": the spec names no list and the wire carries none. Only non-charging guidance is shown ("ask the school office about other ways to pay", "ask a person at the school office for help"). No school-specific channel, bank or phone number is shown because none is on the wire.
- "Settled": the intent response has no ledger settlement fact id, so neither surface ever says settled; a `settled` state reads reconciliation pending. Field to add if a settled message is wanted: a ledger settlement fact id on `FinanceCollectionProviderIntentResponseDto`.
- Clear the detail on any session event except a same-person token refresh (portal `REFRESHED`), failing closed.
- Standing reading (d)/(e): no backend operation, DTO, route or wire field was added or changed.

## Open items named, not built

- The generated Dart client `packages/dart-sdk/mobile` has only attendance, events and grades operations; it has no `ProviderIntentController_read`. The native screen therefore depends on the `PayerIntentSource` interface (read only) and no adapter is written; the CTO's batch regeneration adds the operation and the adapter then implements `PayerIntentSource` through `brightpath_mobile_api`. No route registers the screen (FR-005: not enabled by any release profile).
- The portal reads through the existing `backendApi` (same-origin BFF client of `@brightpath/shared/api`); the generated shared projection has no intent operation either.
- `ProviderIntent` in `collection-types.ts` (`reserved: {amount, currency}`) does not match the wire (`reserved_amount`, `currency`); the payer view uses the wire shape and the operator type was left unchanged.
- Locales: en and fr are written; sw, ar, ha, yo and am are machine-drafted, UNREVIEWED translations added because `locale-parity.test.ts` (portal, equality against its baseline) and `fr_012_locale_activation_gate_test.dart` (native, every ARB carries every English key) fail when any locale lacks a key, and a baseline may not be raised. Only English is admitted (FIRST_SCHOOL_PORTAL_V1), so none of these drafts is shown to a payer; a native-language reviewer must check the payment wording before any of them is enabled.

## Wire-shape changes

None. `backend/openapi.json` and the Dart SDK were not regenerated.

## Checks run (this session)

- Portal: `npx vitest run src/tests/i18n src/pages/finance/collection/payer` printed `Tests  59 passed (59)`.
- Flutter: `flutter test` on the payer test plus `fr_012_locale_activation_gate_test.dart` and `fr_016_single_part_name_test.dart` printed `All tests passed!`; `flutter analyze` on `lib/features/payments`, the payer test and `lib/l10n` printed `No issues found!`. Whole-app `flutter analyze` prints `1433 issues found.`; the only one in this change (a trailing comma in the test) was fixed, the other 1432 are in files this change does not touch.
- Backend: jest on `f19-row-proofs-us-19-10.spec.ts` printed `Tests:       8 passed, 8 total`; prettier and eslint on it are clean. No backend production code changed, so tsc and the build were not run.
- `node scripts/check-skip-ratchet.mjs` printed `PASS` (44 skipped, 0 unmarked); `node scripts/check-spec-traceability.mjs` printed `PASS`; vacuous ratchet printed `PASS`; gitleaks printed `no leaks found`.
- NOT PASSED: `bash scripts/semgrep-invariants-ratchet.sh` printed `FAIL: Semgrep reported new or changed scan errors; refusing a partial-scan baseline comparison:` for `backend/src/financial/financial.service.spec.ts: Timeout` (a file this change does not touch; the host was running many jobs). It was not re-run.
- The cast grep of the required form printed 4: all four are `as any` lines in `backend/src/grades/grades.controller.spec.ts`, from earlier commits on this branch and outside this job's paths. None is in a file this job added or changed.
