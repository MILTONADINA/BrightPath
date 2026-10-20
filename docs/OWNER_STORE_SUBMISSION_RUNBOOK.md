# Owner Runbook — Android Release Signing & Play Store Submission

> Everything in `docs/NATIVE_LAUNCH_PENDING.md` items 1–3 reduced to exact,
> copy-paste steps. These are **owner-only** because they create the app's
> permanent signing identity and use your developer accounts — an AI/CI must
> never generate or hold these. CI (`flutter-release.yml`) is already wired to
> consume the secrets you create here.

Last updated: 2026-06-10

---

## 1. Generate the upload keystore (ONE TIME — guard this file like a password)

The keystore IS your app's identity on Play. If you lose it you can never push
another update under the same listing (unless you enrolled in Play App Signing,
which you should — see step 3). Generate it on your own machine:

```bash
keytool -genkey -v \
  -keystore brightpath-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias brightpath
# It prompts for: keystore password, key password, and your name/org/locale.
# Store BOTH passwords in your password manager. Back up the .jks file to
# secure offline storage. Do NOT commit it (the repo already gitignores it).
```

## 2. Add the four signing secrets to GitHub Actions

```bash
# from the repo root, with the .jks you just made:
gh secret set KEYSTORE_BASE64   < <(base64 -w0 brightpath-release.jks)   # macOS: base64 -i brightpath-release.jks
gh secret set KEYSTORE_PASSWORD                                          # paste the keystore password
gh secret set KEY_PASSWORD                                              # paste the key password
gh secret set KEY_ALIAS         < <(printf 'brightpath')
```
`flutter-release.yml` decodes `KEYSTORE_BASE64` to `android/brightpath-release.jks`
and writes `android/key.properties` from the other three — already implemented.
(The non-keystore release secrets — `API_BASE_URL`, `SUPABASE_URL`,
`SUPABASE_ANON_KEY`, `SENTRY_DSN` — were set on 2026-06-10 and the release
workflow's preflight will confirm them.)

## 3. Produce the signed release artifacts

Tag a release — once `docs/architecture/native-release-profile-approval.json`
is merged (INV-VERIFY-063; the `release-guard` job fails the run before signing
without it) and the `SENTRY_DSN` secret is set, the workflow builds the signed
AAB (Play) + APK (sideload):

```bash
git tag v1.0.0 && git push origin v1.0.0     # triggers flutter-release.yml
# or: gh workflow run flutter-release.yml
```
Download the AAB from the workflow's release artifacts. (CI already builds a
DEBUG APK on every push to prove the app compiles — verified 2026-06-10, run
27299854905; the signed path only adds your keystore.)

## 4. Play Console — first submission

1. Create the app in Play Console (account: miltonadina@gmail.com).
2. **Enrol in Play App Signing** when prompted — Google holds the app signing
   key, your upload key (step 1) only signs uploads. This is the safety net if
   the upload keystore is ever lost.
3. Upload the AAB to the **Internal testing** track first; add yourself as a
   tester; install via the opt-in link and smoke-test the daily flows on a real
   low-end device (this also satisfies the on-device E2E + 3G items below).
4. Complete the store listing: title, short/full description, screenshots
   (phone + 7" + 10"), feature graphic, content rating questionnaire, **Data
   Safety form** (declare: collects student PII, encrypted in transit, not sold;
   tenant-scoped), target audience, and the **privacy-policy URL** (the legal
   pages exist — confirm the public URL in the listing).
5. Promote Internal → Closed/Open testing → Production after review.

## 5. iOS (deferred — SD-1)

Deferred until Apple Developer Program enrolment (miltonadina@gmail.com). When
ready: create the App Store Connect record + signing certs + provisioning
profile + the `aps-environment` push entitlement, then
`flutter build ipa --release` (config in `ios/` is ready: bundle id + team set,
deployment target iOS 13).

## 6. On-device E2E + low-end / 3G load (needs your hardware)

These could not run in the CI sandbox (the Android emulator has no hardware
acceleration there). On any real Android phone (ideally a Galaxy A03-class
2 GB device) with the internal-testing build from step 4:
- **Per-role E2E**: log in as admin, teacher, parent, student, nurse, security;
  confirm each lands on its own dashboard; exercise the primary action.
- **Offline→sync**: airplane-mode → mark attendance / log a clinic visit / log
  a patrol round → re-enable network → confirm the sync badge drains to 0
  (the crash-recovery + live-counter fixes from the audit are in this build).
- **3G/low-end**: throttle to 3G (developer options or a real slow network),
  confirm cold start + daily flows stay usable; watch for jank on scroll.
- Optional zero-hardware alternative: wire **Firebase Test Lab** into CI
  (`gcloud firebase test android run` with the debug+test APK) for automated
  on-device E2E — ask Claude to author that workflow.
