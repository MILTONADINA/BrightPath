# Flutter Guidelines

## Native architecture

Flutter targets iOS and Android phones, using Material 3/Cupertino. Desktop
users use the portal/PWA. No React/MUI embedding or WebView primary shell.
Use `docs/architecture/NATIVE_APP_ARCHITECTURE.md` for architecture changes and
`docs/architecture/specs/UX_SPEC.md` for screens; create wireframes before
building screens. Paths in this guide are repository-root-relative.

## API and credential custody

Consume the generated `brightpath_mobile_api` projection at
`packages/dart-sdk/mobile`. Backend OpenAPI is canonical; do not hand-write
duplicate API wrappers or hand-edit generated code.

One native session authority owns provider credentials through one
platform-backed secure adapter, exposing them only to authenticated NestJS
transport. Direct provider Auth is allowed for Flutter; business data still
goes through NestJS. The safe at-rest provider-session representation remains
a threat-model/ADR decision; the native release profile stays disabled until
that decision is approved and proved.

Publishing a signed release is gated fail-closed (INV-VERIFY-063) on a valid
`docs/architecture/native-release-profile-approval.json`, validated by
`scripts/check-native-release-approval.sh`; a missing, empty or partial file
blocks `.github/workflows/flutter-release.yml` before signing or upload. A tag run must
be `vMAJOR.MINOR.PATCH` without leading zeros, on `origin/main` history.
Required fields: `status` `"approved"`, `session_custody_adr` (`ADR-NNN`),
`session_custody_adr_status` `"accepted"`, `approved_by`, `approval_date`
(`YYYY-MM-DD`, 2026-01-01 to today UTC) and `release_profile` equal to the
workflow's `NATIVE_RELEASE_PROFILE` (`native-android-production`).

## Offline and release controls

- Use Drift/SQLite for structured offline data, not SharedPreferences. Queue only generated, allowlisted operation records with durable intent, explicit conflict/indeterminate states and custody-aware quarantine/purge; never arbitrary HTTP mutations.
- Approved release profiles define each journey's offline boundary and its measured low-end Android/adverse-network budgets. Preserve shared-device privacy and recovery.
- Optional mobile pinning stays disabled until an accepted rotation/recovery ADR is evidenced. `badCertificateCallback` or a placeholder fingerprint is not pinning.
- Forced updates stay disabled until an accepted signed app-support policy preserves offline recovery; do not hard-code or silently fail open that check.

## Development

Run these from `apps/flutter/` (a standalone Dart/pub project):

```bash
flutter run
flutter build apk
flutter build ios
flutter test
```

Flutter `lib` files are capped at 200 lines; consult the source guard for
exemptions. Use the Flutter section of `docs/audit/VERIFICATION.md` for canonical
evidence: a debug build or unit/widget test is not a signed store artifact.
