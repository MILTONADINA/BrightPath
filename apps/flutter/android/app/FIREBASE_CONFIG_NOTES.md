# Why google-services.json is COMMITTED here

Root `.gitignore:103` carries a blanket `**/google-services.json`. That rule is
the usual advice, and here it was actively harmful: the Google Services Gradle
plugin fails the RELEASE build outright without this file
(`:app:processReleaseGoogleServices — File google-services.json is missing`), so
a clean clone could not build a release Android artifact at all, and before the
plugin was wired it built fine while push notifications silently never worked.

`app/.gitignore` therefore negates it with `!google-services.json`. Do not remove
that negation.

## It is safe to commit

The file holds public client identifiers — project id, project number, app id,
storage bucket hostname and the Android API key. Field by field there is no
service-account key, OAuth secret, FCM server key or signing material in it.

This is not a theoretical claim: all of those values were extracted from the
FRESH RELEASE AAB itself (`base/resources.pb`), so they already ship to everyone
who installs the app. Withholding them from git protects nothing.

What actually authorises sending a push is a SEPARATE server credential —
`FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`, loaded by
backend/src/notifications/notification-push.service.ts. Those are real secrets
and must NEVER be committed. Device-token registration is additionally gated by
a Supabase-authenticated Nest endpoint, so this public key does not control any
BrightPath user or tenant authorisation.

**Caveat — do not repeat the earlier mistake in the other direction.** An
earlier draft of this file claimed the key is protected by "package-name + SHA-1
restrictions". That was ASSERTED, NOT VERIFIED. This repository contains no
API-key restriction config, no SHA-1 fingerprint, no Firebase Security Rules
files, and no App Check (`firebase_app_check` is absent, and
docs/architecture/PREFLIGHT_CHECKLIST.md already records app attestation as not
implemented). The key's live restriction state can only be seen in the Google
Cloud console. Owner action: confirm this key is restricted to Firebase APIs and
to the Android package + release signing SHA-1 —
https://console.cloud.google.com/apis/credentials

Scope note: the app depends only on firebase_core and firebase_messaging. There
are no Firestore, Realtime Database, Storage, Firebase Auth or callable-Function
calls, so an unrestricted key's blast radius today is limited — but that is a
property of current usage, not a control, and it changes the day a Firebase data
product is added.

## A caution learned the hard way, 2026-07-28

An audit flagged this file as "fabricated credentials" because its values
appeared nowhere in the repo, git history, or docs — and it was deleted. That
inference was wrong: the file is gitignored at root, so absence from git is
exactly what you should expect, and the values matched the genuine Firebase
download byte for byte.

Absence from version control is not evidence of forgery for a gitignored file.
To check whether a config is real, compare it against the source of truth
(the Firebase console, or a fresh download) — not against the repo.

## iOS still needs its counterpart

`ios/Runner/GoogleService-Info.plist` is still absent. Download it from the same
project (**brghtpath-e1f46**) and add it through **Xcode**, so it joins the
Runner target's Resources build phase — copying the file into the folder is not
enough; it must appear in `project.pbxproj` or iOS Firebase init fails and no
APNs token is ever registered.
