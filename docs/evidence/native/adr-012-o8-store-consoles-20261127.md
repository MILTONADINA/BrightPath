# ADR-012 owner decision O8: store consoles read (2026-11-27)

Scope: ADR-012 owner decision O8 ("Confirm in the store consoles that no build
with the dual-key layout was ever distributed"). This record approves nothing.
It does not change ADR-012, its Status, the threat model or any release
profile. No screenshot is copied here and no account identifier is recorded.

## What was read

Both consoles were read on 2026-11-27, read-only, in the owner's own signed-in
browser session.

- Google Play Console, 21:32 CST. One developer account. Production: 0 apps.
  Publishing submissions in the past 12 months: 0 apps. The app list holds one
  unrelated app, in closed testing. No app uses the package
  `school.brightpath.brightpath` and no app is named BrightPath.
- App Store Connect, 21:34 CST. The apps page lists one unrelated app. No app
  uses the bundle id `school.brightpath.brightpath` and no app is named
  BrightPath. Without an app record no build can be uploaded to TestFlight or
  the App Store.

## What this shows

No BrightPath app record exists in either store console, so no BrightPath build
(with any key layout) was distributed through Google Play, the App Store or
TestFlight from these accounts.

## What it does not show

Apps that were created and later removed are not listed on these pages, and
builds handed over outside the stores (an APK or an ad hoc build) leave no
trace in a console. The owner's own confirmation covers both.

## Owner confirmation

Recorded 2026-11-27 21:35 CST, in chat, "yes" to both questions: no BrightPath
app was ever created and removed in either console, and no BrightPath build was
ever given to anyone outside the stores other than on the owner's own test
devices. O8 is confirmed.
