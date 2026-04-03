# Play Store Build Guide

> Step-by-step instructions for building and submitting BrightPath to Google Play.
> Last updated: 2026-04-02

---

## Prerequisites

- Flutter SDK 3.5+ installed and on PATH
- Android SDK with build-tools 34+
- Java 17 (for keytool and Gradle)
- Google Play Console access (miltonadina@gmail.com)
- Production environment variables: `SENTRY_DSN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`

---

## 1. Create the Release Keystore

> **WARNING:** The keystore is the identity of your app on Google Play. If you lose it,
> you cannot update the app. Back it up securely (e.g., encrypted cloud storage).
> Never commit it to version control.

**Option A: Use the automated script (recommended)**

```bash
# From repo root
bash scripts/generate-android-keystore.sh
```

This generates a 4096-bit RSA keystore at `apps/flutter/android/brightpath-release.jks`
and creates `key.properties` automatically.

**Option B: Manual creation**

```bash
keytool -genkey -v \
  -keystore ~/brightpath-release.jks \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias brightpath
```

You will be prompted for:
- Keystore password (use a strong password, store it in a password manager)
- Key password (can be the same as keystore password)
- Name, organization, country code (use "BrightPath", "BrightPath Education", "KE" or your country)

**After creation, verify the keystore:**

```bash
keytool -list -v -keystore ~/brightpath-release.jks -alias brightpath
```

---

## 2. Configure Key Properties

Create `apps/flutter/android/key.properties` (already gitignored):

```properties
storePassword=<your-keystore-password>
keyPassword=<your-key-password>
keyAlias=brightpath
storeFile=<absolute-path-to>/brightpath-release.jks
```

**Example paths:**
- Linux/macOS: `storeFile=/home/milton/brightpath-release.jks`
- Windows: `storeFile=C:\\Users\\milton\\brightpath-release.jks`

The build system (`android/app/build.gradle.kts`) automatically reads this file and
uses it for release signing. If the file is missing, debug signing is used as fallback.

---

## 3. Build the Release AAB (for Play Store)

The AAB (Android App Bundle) is what Google Play requires. Play generates optimized
APKs per device from it.

```bash
cd apps/flutter

flutter build appbundle --release \
  --dart-define=SENTRY_DSN=<your-sentry-dsn> \
  --dart-define=SUPABASE_URL=<your-supabase-url> \
  --dart-define=SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

**Output:** `build/app/outputs/bundle/release/app-release.aab`

**What the release build does (configured in build.gradle.kts):**
- R8 minification and obfuscation (reduces APK size ~30%)
- Resource shrinking (removes unused resources)
- Language/density/ABI splits in the bundle (smaller per-device downloads)
- Signs with your release keystore

**Verify the AAB:**

```bash
# Check AAB size (should be under 150 MB, typically ~15-25 MB for BrightPath)
ls -lh build/app/outputs/bundle/release/app-release.aab

# Optional: use bundletool to inspect
# https://github.com/google/bundletool
java -jar bundletool.jar build-apks \
  --bundle=build/app/outputs/bundle/release/app-release.aab \
  --output=build/app/outputs/bundle/release/app-release.apks \
  --ks=~/brightpath-release.jks \
  --ks-key-alias=brightpath
```

---

## 4. Build Release APKs (for Direct Testing)

Split APKs let you test on real devices before uploading to Play.

```bash
cd apps/flutter

flutter build apk --release --split-per-abi \
  --dart-define=SENTRY_DSN=<your-sentry-dsn> \
  --dart-define=SUPABASE_URL=<your-supabase-url> \
  --dart-define=SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

**Output (three APKs):**

| File | Architecture | Target Devices |
|------|-------------|----------------|
| `app-arm64-v8a-release.apk` | ARM 64-bit | Most modern phones (Galaxy A03, etc.) |
| `app-armeabi-v7a-release.apk` | ARM 32-bit | Older budget phones |
| `app-universal-release.apk` | All ABIs | Sideloading / general testing |

Located in: `build/app/outputs/flutter-apk/`

---

## 5. Install on Device for Testing

### Via ADB (USB connected device)

```bash
# List connected devices
adb devices

# Install the appropriate APK (arm64 for most modern devices)
adb install build/app/outputs/flutter-apk/app-arm64-v8a-release.apk

# Or install universal APK if unsure about architecture
adb install build/app/outputs/flutter-apk/app-universal-release.apk
```

### Via File Transfer

1. Copy the APK to the device (USB, cloud drive, email)
2. Open the APK on the device
3. Allow "Install from unknown sources" if prompted
4. Tap Install

### Smoke Test After Install

- Verify the app icon shows "BrightPath" (not a debug banner)
- Verify no debug overlay or performance overlay is visible
- Verify the app connects to production Supabase (not localhost)
- Verify Sentry is capturing errors (check Sentry dashboard)

---

## 6. Pre-Submission Test Checklist

Before uploading to Play Store, run through the full test checklist in
[TEST_CHECKLIST.md](TEST_CHECKLIST.md). All four user journeys must pass:

1. **Admin journey** -- onboarding, dashboard, reports, staff management
2. **Teacher journey** -- attendance, grades, offline mode, sync
3. **Parent journey** -- fees, M-Pesa payment, receipts, notifications
4. **Owner journey** -- multi-school dashboard, analytics, school switching

---

## 7. Play Store Upload (Internal Testing Track)

### First-Time Setup (one-time)

1. Go to [Google Play Console](https://play.google.com/console)
2. Sign in with miltonadina@gmail.com
3. Create a new app:
   - App name: **BrightPath - School Management**
   - Default language: English (United States)
   - App type: App (not Game)
   - Free
4. Complete the **Store listing** using content from [LISTING.md](LISTING.md):
   - Short description, full description, screenshots, feature graphic
5. Complete the **Content rating** questionnaire (select "Education", no violence/etc.)
6. Complete the **Target audience** section:
   - Target age: All ages (but primary users are adults -- teachers, parents, admins)
   - Not primarily child-directed
7. Complete the **App access** section:
   - App requires login -- provide test credentials for reviewer
8. Complete the **Data safety** section:
   - Data collected: name, email, phone (for accounts); student records (for school management)
   - Data encrypted in transit: Yes
   - Data deletion mechanism: Yes (account deletion via settings)
9. Set up **App signing by Google Play** (recommended):
   - Let Google manage the app signing key
   - Upload your upload key (from your keystore)

### Upload the AAB

1. Go to **Testing > Internal testing**
2. Click **Create new release**
3. Upload `app-release.aab`
4. Add release notes from [RELEASE_NOTES.md](RELEASE_NOTES.md)
5. Click **Review release**
6. Click **Start rollout to Internal testing**

### Add Internal Testers

1. Go to **Testing > Internal testing > Testers**
2. Create a testers list (e.g., "BrightPath Team")
3. Add email addresses of testers
4. Share the opt-in link with testers
5. Testers accept the invite and can install from Play Store

### Promote to Beta / Production

Once internal testing passes:

1. **Internal > Beta:** Go to internal testing release, click **Promote release > Beta**
2. **Beta > Production:** Go to beta release, click **Promote release > Production**
3. Production requires all store listing sections to be complete
4. Google review typically takes 1-3 days for new apps

---

## 8. Version Bumping

For subsequent releases, update the version in `pubspec.yaml`:

```yaml
version: 1.0.1+2   # format: major.minor.patch+buildNumber
```

- `versionName` (1.0.1) -- displayed to users on Play Store
- `versionCode` (+2) -- must increment with every upload, Play rejects duplicates

Then rebuild and upload following steps 3 and 7.

---

## 9. Troubleshooting

### "Keystore was tampered with, or password was incorrect"
- Double-check the password in `key.properties`
- Ensure `storeFile` path is correct and the .jks file exists

### "The APK or Android App Bundle was not signed"
- Ensure `key.properties` exists in `apps/flutter/android/`
- Run `flutter clean` then rebuild

### "Version code N has already been used"
- Increment the build number in `pubspec.yaml` (the `+N` part)

### R8/ProGuard errors during release build
- Check `android/app/proguard-rules.pro` for missing keep rules
- Run with `--verbose` to see which class is being stripped

### AAB is too large
- Current config splits by ABI, language, and density -- this should keep it small
- Check for accidentally bundled assets (images, fonts) in `pubspec.yaml`

---

## Quick Reference

**Using the build script (recommended):**

```bash
# From repo root — set env vars first
export SUPABASE_URL=https://xxxxx.supabase.co
export SUPABASE_ANON_KEY=eyJ...
export SENTRY_DSN=https://xxxxx@sentry.io/xxxxx

# Build both AAB and APKs
bash scripts/build-android-release.sh

# Build only AAB (for Play Store upload)
bash scripts/build-android-release.sh --aab

# Build only APKs (for device testing)
bash scripts/build-android-release.sh --apk

# Skip clean step for faster rebuilds
bash scripts/build-android-release.sh --aab --skip-clean
```

**Manual build:**

```bash
cd apps/flutter
flutter clean
flutter pub get
flutter build appbundle --release \
  --dart-define=SENTRY_DSN=<dsn> \
  --dart-define=SUPABASE_URL=<url> \
  --dart-define=SUPABASE_ANON_KEY=<key>

# Output location
ls -lh build/app/outputs/bundle/release/app-release.aab
```

---

## Why Not Fastlane?

For a solo developer, Fastlane adds a Ruby dependency chain (Bundler, Gemfile, fastlane
gem + plugins) for marginal benefit over the build script above. The manual Play Console
upload takes ~2 minutes. If CI/CD automation becomes needed later, consider either:

- **GitHub Actions** with `subosito/flutter-action` (build AAB, upload via
  `r0adkll/upload-google-play` action)
- **Fastlane** with the `supply` plugin (if you need more complex release management)
